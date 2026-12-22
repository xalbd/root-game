import type { ClearingId, Seat } from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import type { Names } from './names.ts';
import { sentence } from './sentence.ts';

/** Put the received part of the log in place. Null means we missed something and need the whole log again. */
export function spliceLog(log: PublicLogEntry[], part: RoomState['log']): PublicLogEntry[] | null {
  return part.from > log.length ? null : [...log.slice(0, part.from), ...part.entries];
}

/** Versions of the actions that a later undo took back. */
export function undoneVersions(log: PublicLogEntry[]): Set<number> {
  const undone = new Set<number>();
  log.forEach((entry, i) => {
    if (entry.type !== 'undo') return;
    for (const e of log.slice(0, i))
      if (e.type === 'step' && e.version > entry.toVersion) undone.add(e.version);
  });
  return undone;
}

export type Battle = { attacker: Seat; defender: Seat; at: ClearingId };

/** The battle being fought now, if any. */
export function activeBattle(log: PublicLogEntry[]): Battle | null {
  const undone = undoneVersions(log);
  let battle: Battle | null = null;
  for (const entry of log) {
    if (!('events' in entry) || undone.has(entry.version)) continue;
    for (const e of entry.events) {
      if (e.type === 'battleStarted') battle = { attacker: e.attacker, defender: e.defender, at: e.at };
      if (e.type === 'battleEnded' || e.type === 'gameWon') battle = null;
    }
  }
  return battle;
}

export interface LogLine {
  text: string;
  undone: boolean;
}
/** One thing a player did, with everything that followed from it. */
export interface LogGroup {
  key: number;
  /** Whose action it was, or null for the game itself. */
  seat: Seat | null;
  kind: 'turn' | 'action' | 'undo' | 'rejoin';
  lines: LogLine[];
}

export function groupLog(log: PublicLogEntry[], names: Names): LogGroup[] {
  const undone = undoneVersions(log);
  const groups: LogGroup[] = [];
  let inBattle = false;

  const add = (seat: Seat | null, kind: LogGroup['kind'], text: string, isUndone: boolean) =>
    groups.push({ key: groups.length, seat, kind, lines: [{ text, undone: isUndone }] });

  for (const entry of log) {
    if (entry.type === 'undo') {
      add(entry.seat, 'undo', undoText(names.seat(entry.seat), entry.agreed), false);
      inBattle = false;
      continue;
    }
    if (entry.type === 'rejoin') {
      add(entry.seat, 'rejoin', rejoinText(names.seat(entry.seat), names.seat(entry.by)), false);
      inBattle = false; // what follows goes below this line
      continue;
    }
    const isUndone = entry.type === 'step' && undone.has(entry.version);
    if (entry.type === 'start') add(0, 'turn', `The game starts. ${names.seat(0)} goes first`, false);

    // Answers to an ambush belong with the battle they are part of, not in a group of their own.
    let group = inBattle ? groups.at(-1) : undefined;
    entry.events.forEach((e, i) => {
      if (e.type === 'battleStarted') inBattle = true;
      if (e.type === 'battleEnded') inBattle = false;
      if (e.type === 'turnStarted') {
        add(e.seat, 'turn', `Turn ${e.number}: ${names.seat(e.seat)}`, isUndone);
        group = undefined;
        return;
      }
      const text = sentence(e, names, entry.events[i - 1]);
      if (!text) return;
      if (group) group.lines.push({ text, undone: isUndone });
      else {
        const seat = entry.type === 'step' ? entry.seat : null;
        add(seat, 'action', text, isUndone);
        group = groups.at(-1);
      }
    });
  }
  return groups;
}

const undoText = (name: string, agreed: boolean) =>
  agreed
    ? `${name} took back an action, and everyone agreed. The deck was reshuffled.`
    : `${name} took back an action.`;

const rejoinText = (name: string, by: string) => `${name} rejoined on a new device, confirmed by ${by}.`;
