import type { BattleView, ClearingId, PublicEvent, Seat, SideRoll } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { positionsIn } from './replay.ts';

/** The parts of a battle in the order of Law 4.3, as the players know them. */
export const STEPS = ['Ambush', 'Dice', 'Effects', 'Hits'] as const;
const STEP_OF: Record<string, number> = {
  beforeRoll: 1,
  strike: 1,
  afterStrike: 1,
  roll: 1,
  afterRoll: 2,
  count: 2,
  hits: 3,
  banish: 3,
  end: 3,
};
export const stepOf = ({ stage }: BattleView): number => STEP_OF[stage] ?? 0;

/** The last battle, from the log. */
export interface LoggedBattle {
  attacker: Seat;
  defender: Seat;
  at: ClearingId;
  /** Null before the roll, or if an ambush ended the battle before it. */
  rolls: { attacker: SideRoll; defender: SideRoll } | null;
  /** The defender could not fight back, which costs them an extra hit (Law 4.3.5.2). */
  defenseless: boolean;
  /** What gave the defender the higher roll, by its name. */
  swappedBy: string | null;
  /** Who played one, and whether an ambush of the attacker cancelled it (Law 4.3.1). */
  ambush: { by: Seat; isFoiled: boolean; hits: number } | null;
  events: PublicEvent[];
  isOver: boolean;
  /** The version it started with, which tells it from any other. */
  begun: number;
}

/** The battle that goes on, or that ended with the last thing that happened. `played` is without what was taken back. */
export function latestBattle(played: PublicLogEntry[]): LoggedBattle | null {
  const latest = positionsIn(played).at(-1);
  const events = played.flatMap((e) =>
    'events' in e ? e.events.map((event) => ({ event, version: e.version })) : [],
  );
  const start = events.findLastIndex(({ event }) => event.type === 'battleStarted');
  const first = events[start]?.event;
  if (first?.type !== 'battleStarted') return null;
  const end = events.findIndex(({ event }, i) => i > start && event.type === 'battleEnded');
  const isOver = end >= 0;
  if (isOver && events[end]?.version !== latest) return null;
  const during = events.slice(start, isOver ? end : undefined).map(({ event }) => event);
  const rolled = during.find((e) => e.type === 'diceRolled');
  const ambush = during.find((e) => e.type === 'ambushPlayed' && !e.foil);
  const counted = during.find((e) => e.type === 'hitsCounted');
  const side = (name: 'attacker' | 'defender', roll: Omit<SideRoll, 'ignored'>): SideRoll => {
    const [before, after] = [roll.capped + roll.extra, counted?.hits[name]];
    // The log has only the total after effects, which either add hits or ignore some.
    const change = after === undefined ? 0 : after - before;
    return {
      ...roll,
      extra: roll.extra + Math.max(0, change),
      ignored: Math.max(0, -change),
      from: counted?.from?.[name] ?? roll.from,
    };
  };
  return {
    attacker: first.attacker,
    defender: first.defender,
    at: first.at,
    rolls: rolled
      ? { attacker: side('attacker', rolled.hits.attacker), defender: side('defender', rolled.hits.defender) }
      : null,
    defenseless: rolled?.defenseless ?? false,
    swappedBy: rolled?.swappedBy ?? null,
    ambush:
      ambush?.type === 'ambushPlayed'
        ? {
            by: ambush.seat,
            isFoiled: during.some((e) => e.type === 'ambushPlayed' && e.foil),
            hits: ambush.hits ?? 2,
          }
        : null,
    events: during,
    isOver,
    begun: events[start]?.version ?? 0,
  };
}

/** What a side of this battle has lost so far. */
export function lossesOf({ events }: LoggedBattle, seat: Seat) {
  const removed = events.flatMap((e) =>
    e.type === 'piecesRemoved' && e.cause === 'battle' ? e.pieces.filter((p) => p.seat === seat) : [],
  );
  const pieces = [...Map.groupBy(removed, (p) => `${p.kind}:${p.name}`).values()].flatMap((same) =>
    same[0] ? [{ ...same[0], count: same.reduce((n, p) => n + p.count, 0) }] : [],
  );
  const items = events.flatMap((e) =>
    e.type === 'itemsChanged' && e.seat === seat && e.damaged ? e.ids : [],
  ).length;
  return { pieces, items };
}

export const hitsOf = ({ capped, extra, ignored }: SideRoll) => Math.max(0, capped + extra - ignored);
