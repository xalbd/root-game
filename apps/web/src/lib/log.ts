import type { ClearingId, Hits, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import { count, join, type Names, warriors } from './names.ts';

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

/** A sentence for the log, or null when another line already says it. */
export function sentence(e: PublicEvent, names: Names, previous?: PublicEvent): string | null {
  const { seat, clearing, card } = names;
  switch (e.type) {
    case 'turnStarted':
      return `Turn ${e.number}: ${seat(e.seat)}`;
    case 'cardMoved':
      if (previous?.type === 'ambushPlayed' && previous.card === e.card) return null;
      return cardSentence(e, names);
    case 'deckShuffled':
      return 'The discard pile was shuffled into a new deck.';
    case 'warriorsPlaced':
      return `${seat(e.seat)} placed ${warriors(e.count)} in ${clearing(e.at)}.`;
    case 'warriorsMoved': {
      const whose = e.actor === e.seat ? '' : ` of ${seat(e.seat)}'s`;
      const what = whose ? `${e.count}${whose} warriors` : warriors(e.count);
      return `${seat(e.actor)} moved ${what} from ${clearing(e.from)} to ${clearing(e.to)}.`;
    }
    case 'warriorsRemoved':
      return `${seat(e.seat)} lost ${warriors(e.count)} in ${clearing(e.at)}.`;
    case 'battleStarted':
      return `${seat(e.attacker)} attacked ${seat(e.defender)} in ${clearing(e.at)}.`;
    case 'ambushPlayed':
      return e.foil
        ? `${seat(e.seat)} foiled the ambush with ${card(e.card)}.`
        : `${seat(e.seat)} ambushed with ${card(e.card)}.`;
    case 'ambushDeclined':
      return e.foil ? `${seat(e.seat)} did not foil the ambush.` : `${seat(e.seat)} played no ambush.`;
    case 'diceRolled': {
      const [high, low] = [Math.max(...e.dice), Math.min(...e.dice)];
      return [
        `Dice: ${high} and ${low}.`,
        hitSentence(`${seat(e.attacker)} attacks`, e.hits.attacker),
        hitSentence(`${seat(e.defender)} defends`, e.hits.defender),
      ].join(' ');
    }
    case 'battleEnded':
      return null;
    case 'scored':
      return `${seat(e.seat)} scored ${count(e.points, 'point')} for ${e.reason.replace(/^practice: /, '')}.`;
    case 'gameWon':
      return `${join(e.winners.map(seat))} won the game!`;
    default:
      return e satisfies never;
  }
}

function hitSentence(who: string, { rolled, capped, extra }: Hits): string {
  const notes = [
    capped < rolled && `only ${capped} of the ${rolled} rolled, limited by warriors there`,
    extra > 0 && `includes ${extra} extra`,
  ].filter(Boolean);
  return `${who} for ${count(capped + extra, 'hit')}${notes.length ? ` (${notes.join('; ')})` : ''}.`;
}

function cardSentence(e: Extract<PublicEvent, { type: 'cardMoved' }>, { seat, card }: Names): string {
  const what = e.card === null ? 'a card' : card(e.card);
  const { from, to } = e;
  if (to.zone === 'hand') {
    if (from.zone === 'hand') return `${seat(from.seat)} gave ${seat(to.seat)} ${what}.`;
    if (from.zone === 'discard') return `${seat(to.seat)} took ${what} from the discard pile.`;
    return e.card === null
      ? `${seat(to.seat)} drew a card.`
      : `${seat(to.seat)} drew ${what}. Only you see which.`;
  }
  if (from.zone === 'hand') {
    return to.zone === 'discard'
      ? `${seat(from.seat)} discarded ${what}.`
      : `${seat(from.seat)} returned ${what} to the deck.`;
  }
  return to.zone === 'discard' ? `${upper(what)} was discarded.` : `${upper(what)} was returned to the deck.`;
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
