import type { FactionEvent } from '../../core/events.ts';
import { type Ctx, clearingAt, type Game } from '../../core/module.ts';
import type { ClearingId, Item, Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { pawnAt, warriorsAt } from '../../rules/queries.ts';
import { type Character, type Relationship, VAGABONDS } from './board.ts';

/** `aided` counts Aids this turn that haven't improved the relationship yet (Law 9.2.9.1.1). */
export type Relation = { status: Relationship; aided: number };
export type Own = {
  character: Character | null;
  /** Indifferent if missing (Law 9.3.6). */
  relations: Record<Seat, Relation>;
  /** The number of the turn in which an action that is limited to once per turn was last taken. */
  usedIn?: number;
  /** Law 26.12.2: the item that a card counts as, until it is exhausted. */
  coerced?: Item;
  /** Law 9.7.2: the other Vagabond, who keeps the quests of both. */
  questsWith?: Seat;
};
export type OwnEvent =
  | { type: 'characterChosen'; character: Character }
  | { type: 'aided'; seat: Seat; count: number }
  | { type: 'relationshipChanged'; seat: Seat; status: Relationship }
  | { type: 'specialUsed'; turn: number }
  | { type: 'coerced'; item: Item }
  | { type: 'coercedUsed' }
  | { type: 'questsShared'; with: Seat }
  /** Aids only add up within a turn. */
  | { type: 'aidsExpired' };

export function evolve(own: Own, e: OwnEvent): void {
  switch (e.type) {
    case 'characterChosen':
      own.character = e.character;
      return;
    case 'aided':
      own.relations[e.seat] = { status: own.relations[e.seat]?.status ?? 'indifferent', aided: e.count };
      return;
    case 'relationshipChanged':
      own.relations[e.seat] = { status: e.status, aided: 0 };
      return;
    case 'specialUsed':
      own.usedIn = e.turn;
      return;
    case 'coerced':
      own.coerced = e.item;
      return;
    case 'coercedUsed':
      delete own.coerced;
      return;
    case 'questsShared':
      own.questsWith = e.with;
      return;
    case 'aidsExpired':
      for (const relation of Object.values(own.relations)) relation.aided = 0;
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
/** The faction board lies open. */
export function redact(e: OwnEvent): FactionEvent {
  switch (e.type) {
    case 'characterChosen':
    case 'aided':
    case 'relationshipChanged':
    case 'specialUsed':
    case 'coerced':
    case 'coercedUsed':
    case 'questsShared':
    case 'aidsExpired':
      return e;
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
export const record = (c: Ctx, seat: Seat, event: OwnEvent) => c.emit({ type: 'faction', seat, event });

export const ownOf = (g: Game, seat: Seat) => seatOf(g, seat).own as Own;
export const characterOf = (g: Game, seat: Seat): Character | null => ownOf(g, seat).character;
/** For what a character can do once per turn. */
export const isSpent = (g: Game, seat: Seat): boolean => ownOf(g, seat).usedIn === g.s.turn.number;
export const ONCE = 'You have done that this turn.';
export const useUp = (c: Ctx, seat: Seat) => record(c, seat, { type: 'specialUsed', turn: c.s.turn.number });
export const relationOf = (g: Game, seat: Seat, to: Seat): Relation =>
  ownOf(g, seat).relations[to] ?? { status: 'indifferent', aided: 0 };
export const isHostile = (g: Game, seat: Seat, to: Seat): boolean =>
  relationOf(g, seat, to).status === 'hostile';

/** The other Vagabond, if there is one (Law 9.7). */
export const rivalOf = (g: Game, seat: Seat): Seat | undefined =>
  othersOf(g, seat).find((x) => VAGABONDS.includes(seatOf(g, x).faction));
/** Everybody else. A coalition partner keeps their relationship. */
export const othersOf = (g: Game, seat: Seat): Seat[] => [...g.s.seats.keys()].filter((x) => x !== seat);
/** Law 9.2.9: whom there is a relationship with. */
export const relatedTo = (g: Game, seat: Seat): Seat[] => {
  const rival = rivalOf(g, seat);
  return othersOf(g, seat).filter((x) => x !== rival);
};
/** Allied factions with warriors here (Law 9.2.9.2). */
export const alliesAt = (g: Game, seat: Seat, at: ClearingId): Seat[] =>
  othersOf(g, seat).filter((x) => relationOf(g, seat, x).status === 'allied' && warriorsAt(g, at, x) > 0);

/** Null in a forest, or during setup. */
export function clearingOf(g: Game, seat: Seat): ClearingId | null {
  const pawn = pawnAt(g, seat);
  return pawn && clearingAt(pawn);
}
/** For what can only happen in a clearing. */
export function hereOf(g: Game, seat: Seat): ClearingId {
  const here = clearingOf(g, seat);
  if (here === null) throw new Error('the Vagabond is not in a clearing');
  return here;
}
