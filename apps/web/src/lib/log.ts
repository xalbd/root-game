import type { CardId, FactionId, PlayerView, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import { isDiscarded } from './discards.ts';
import type { Names } from './names.ts';
import { sentences } from './sentence.ts';
import { touchedBy } from './touched.ts';
import { addressing, spoken } from './you.ts';

/** Put the received part of the log in place. Null means we missed something and need the whole log again. */
export function spliceLog(log: PublicLogEntry[], part: RoomState['log']): PublicLogEntry[] | null {
  return part.from > log.length ? null : [...log.slice(0, part.from), ...part.entries];
}

/** The first turn begins once every faction has set up. */
export const isSettingUp = (log: PublicLogEntry[]): boolean =>
  !log.some((entry) => 'events' in entry && entry.events.some((e) => e.type === 'phaseStarted'));

/** They haven't had a turn yet, or are in the first one of the game. */
export const isNewToTheTable = (log: PublicLogEntry[], turn: number, seat: Seat): boolean =>
  turn === 1 ||
  !log.some(
    (entry) => 'events' in entry && entry.events.some((e) => e.type === 'phaseStarted' && e.seat === seat),
  );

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

export interface LogLine {
  text: string;
  undone: boolean;
  /** The card that was crafted, if this says so. */
  crafted?: CardId;
  /** Points that whoever acted scored, if this says only that. */
  points?: number;
  /** Only what was paid with, or what happens to a card in the end. */
  isAside?: boolean;
  /** The other players it was done to. */
  touched?: Seat[];
  /** The panel of the battle shows it as well. */
  isOnTray?: boolean;
}
const isOnTray = (e: PublicEvent) =>
  ['battleStarted', 'ambushDeclined', 'diceRolled'].includes(e.type) ||
  (e.type === 'piecesRemoved' && e.cause === 'battle') ||
  (e.type === 'itemsChanged' && !!e.damaged);
const doer = (e: PublicEvent): Seat | undefined =>
  e.type === 'piecesMoved'
    ? e.actor
    : e.type === 'battleStarted'
      ? e.attacker
      : e.type === 'piecesPlaced' || e.type === 'named'
        ? e.seat
        : undefined;

/** One thing a player did, with everything that followed from it. */
export interface LogGroup {
  key: number;
  /** Of the game once this had happened. */
  version: number;
  /** Whose action it was, or null for the game itself. */
  seat: Seat | null;
  kind: 'turn' | 'action' | 'undo' | 'rejoin';
  /** Whose pieces did it, which may be a hireling's. */
  by?: Seat | undefined;
  lines: LogLine[];
  /** How the action began, if somebody else had to answer in between. */
  began?: string | undefined;
}

/** Whether this goes on with an action of whoever's turn it is, after somebody else had to answer first. */
export const isGoingOn = (e: PublicEvent, turn: Seat | null) =>
  turn !== null &&
  ((e.type === 'piecesPlaced' && e.seat === turn) || (e.type === 'piecesMoved' && e.actor === turn));

/** To the player who reads it, or by name if nobody at the table does. */
export function groupLog(log: PublicLogEntry[], of: Names, you: Seat | null = null): LogGroup[] {
  const names = addressing(of, you);
  const undone = undoneVersions(log);
  const groups: LogGroup[] = [];
  let inBattle = false;
  // Until then everyone sets up their own side.
  let isPlaying = false;
  let turn: Seat | null = null;

  let version = 0;
  const add = (
    seat: Seat | null,
    kind: LogGroup['kind'],
    text: string,
    isUndone: boolean,
    more: Pick<LogLine, 'crafted' | 'touched' | 'isOnTray'> = {},
    by?: Seat,
  ) =>
    groups.push({
      key: groups.length,
      version,
      seat,
      kind,
      by,
      lines: [{ text: spoken(text), undone: isUndone, ...more }],
    });

  for (const entry of log) {
    version = entry.version;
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
    if (entry.type === 'start') add(null, 'turn', 'Setup', false);

    // Answers to an ambush belong with the battle they are part of, not in a group of their own.
    let group = inBattle ? groups.at(-1) : undefined;
    // What the end of a turn sets off belongs to the next player.
    let actor = entry.type === 'step' ? entry.seat : null;
    let began: string | undefined;
    isPlaying ||= entry.events.some((e) => e.type === 'phaseStarted');
    for (const { event, text } of sentences(entry.events, names)) {
      if (event.type === 'turnStarted') turn = event.seat;
      if (!inBattle && actor !== null && actor !== turn && isGoingOn(event, turn)) {
        actor = turn;
        const last = groups.at(-1);
        const isSame = last?.kind === 'action' && last.seat === turn && !last.lines[0]?.undone;
        group = isSame ? last : undefined;
        const before = groups.findLast((g) => g.kind === 'turn' || (g.kind === 'action' && g.seat === turn));
        if (!isSame && before?.kind === 'action') began = before.began ?? before.lines[0]?.text;
      }
      const touched = isPlaying ? touchedBy(event, group?.seat ?? actor, names.faction) : [];
      if (event.type === 'turnStarted') {
        add(event.seat, 'turn', text, isUndone);
        group = undefined;
        actor = event.seat;
      } else if (group)
        group.lines.push({
          text: spoken(text),
          undone: isUndone,
          isAside: isDiscarded(event, names.faction),
          touched,
          isOnTray: isOnTray(event),
          points: event.type === 'scored' && event.seat === group.seat ? event.points : undefined,
        });
      else {
        add(
          actor,
          'action',
          text,
          isUndone,
          {
            crafted: event.type === 'cardCrafted' ? event.card : undefined,
            touched,
            isOnTray: isOnTray(event),
          },
          doer(event),
        );
        group = groups.at(-1);
        if (group && began) group.began = began;
        began = undefined;
      }
    }
    inBattle = isInBattle(entry.events, inBattle);
  }
  return groups;
}

/** What stands beside it: the hireling that did it, or the player whose action it was. */
export const markOf = (
  { seat, by }: Pick<LogGroup, 'seat' | 'by'>,
  { seats, hirelings }: Pick<PlayerView, 'seats' | 'hirelings'>,
): FactionId | undefined =>
  hirelings?.find((h) => h.seat === by)?.id ?? seats.find((s) => s.seat === seat)?.faction;

/** To read, with the same thing done several times in a row as one. The last time may have led to more. */
export function foldRepeats(groups: LogGroup[]): (LogGroup & { times: number })[] {
  const folded: (LogGroup & { times: number })[] = [];
  for (const group of groups) {
    const before = folded.at(-1);
    const [first, ...more] = before?.lines ?? [];
    const again = group.lines[0];
    const isSame =
      before?.kind === 'action' &&
      group.kind === 'action' &&
      before.seat === group.seat &&
      more.length === 0 &&
      first?.text === again?.text &&
      first?.undone === again?.undone;
    if (isSame) folded[folded.length - 1] = { ...group, key: before.key, times: before.times + 1 };
    else folded.push({ ...group, times: 1 });
  }
  return folded;
}

/** What an undo by this player would take back, and whether anything came after it. The server picks the same step. */
export function wouldUndo(
  log: PublicLogEntry[],
  seat: Seat,
  names: Names,
  you: Seat | null = null,
): { did: string; isLast: boolean } | null {
  const undone = undoneVersions(log);
  const steps = log.flatMap((e) => (e.type === 'step' && !undone.has(e.version) ? [e] : []));
  const last = steps.findLast((e) => e.seat === seat);
  const [first] = last ? sentences(last.events, addressing(names, you)) : [];
  return last && first ? { did: spoken(first.text), isLast: last === steps.at(-1) } : null;
}

function isInBattle(events: PublicEvent[], before: boolean): boolean {
  const last = events.findLast((e) => e.type === 'battleStarted' || e.type === 'battleEnded');
  return last ? last.type === 'battleStarted' : before;
}

/** Where everything begins that happened since `you` last had a turn, or null if there is nothing to catch up on. */
export function sinceLastTurn(groups: LogGroup[], you: Seat | null): number | null {
  const turns = groups.filter((g) => g.kind === 'turn' && g.seat !== null && !g.lines[0]?.undone);
  const mine = turns.findLastIndex((g) => g.seat === you);
  // On your own turn, what matters came before it.
  const last = mine === turns.length - 1 ? turns.slice(0, mine).findLastIndex((g) => g.seat === you) : mine;
  return last < 0 ? null : (turns[last + 1]?.key ?? null);
}

const undoText = (name: string, agreed: boolean) =>
  agreed
    ? `${name} took back an action, and everyone agreed. The deck was reshuffled.`
    : `${name} took back an action.`;

const rejoinText = (name: string, by: string) => `${name} rejoined on a new device, confirmed by ${by}.`;
