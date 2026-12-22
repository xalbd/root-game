import type { BattleView, ClearingId, PublicEvent, Seat, SideRoll } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { positionsIn } from './replay.ts';

/** The parts of a battle in the order of Law 4.3, as the players know them. */
export const STEPS = ['Ambush', 'Dice', 'Effects', 'Hits'] as const;
const STEP_OF: Record<string, number> = { beforeRoll: 1, roll: 1, afterRoll: 2, count: 2, hits: 3, end: 3 };
export const stepOf = ({ stage }: BattleView): number => STEP_OF[stage] ?? 0;

/** A battle that is over, from the log. */
export interface FoughtBattle {
  attacker: Seat;
  defender: Seat;
  at: ClearingId;
  /** Null if an ambush ended it before the roll. */
  rolls: { attacker: SideRoll; defender: SideRoll } | null;
  events: PublicEvent[];
}

/** The battle that ended with the last thing that happened, if one did. `played` is without what was taken back. */
export function justFought(played: PublicLogEntry[]): FoughtBattle | null {
  const latest = positionsIn(played).at(-1);
  const events = played.flatMap((e) =>
    'events' in e ? e.events.map((event) => ({ event, version: e.version })) : [],
  );
  const end = events.findLastIndex(({ event }) => event.type === 'battleEnded');
  if (events[end]?.version !== latest) return null;
  const start = events.findLastIndex(({ event }, i) => i < end && event.type === 'battleStarted');
  const first = events[start]?.event;
  if (first?.type !== 'battleStarted') return null;
  const during = events.slice(start, end).map(({ event }) => event);
  const rolled = during.find((e) => e.type === 'diceRolled');
  const counted = during.find((e) => e.type === 'hitsCounted');
  const side = (name: 'attacker' | 'defender', roll: Omit<SideRoll, 'ignored'>): SideRoll => {
    const [before, after] = [roll.capped + roll.extra, counted?.hits[name]];
    // The log has only the total after effects, which either add hits or ignore some.
    const change = after === undefined ? 0 : after - before;
    return { ...roll, extra: roll.extra + Math.max(0, change), ignored: Math.max(0, -change) };
  };
  return {
    attacker: first.attacker,
    defender: first.defender,
    at: first.at,
    rolls: rolled
      ? { attacker: side('attacker', rolled.hits.attacker), defender: side('defender', rolled.hits.defender) }
      : null,
    events: during,
  };
}

export const hitsOf = ({ capped, extra, ignored }: SideRoll) => Math.max(0, capped + extra - ignored);
