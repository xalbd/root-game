import type { FactionEvent } from '../../core/events.ts';
import type { Game } from '../../core/module.ts';
import type { CardId, CardSuit, Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';

export type Leader = 'builder' | 'charismatic' | 'commander' | 'despot';
export type Column = 'recruit' | 'move' | 'battle' | 'build';

/** What everyone can see on the Eyrie's board. */
export type EyrieSummary = {
  leader: Leader | null;
  /** Face up, so still available (Law 7.7.3). */
  leadersLeft: Leader[];
  /**
   * `card` is null for a Loyal Vizier. `done` only during their Daylight. `stuck` if the order can't be carried out
   * in full as things stand, which an earlier order may still change.
   */
  decree: Record<Column, { card: CardId | null; suit: CardSuit; done: boolean; stuck: boolean }[]>;
  /** Where they are in it, during their Daylight. */
  current: Column | null;
  /** Points each Evening with the roosts now on the map. */
  points: number;
  /** Cards drawn each Evening. */
  draw: number;
  /** Points lost if they fell into turmoil now. */
  turmoilCost: number;
};

export type Own = {
  leader: Leader | null;
  /** Deposed, until a new clutch (Law 7.7.3.1). */
  faceDown: Leader[];
  /** The orders carried out in the turn with this number. Any other turn starts afresh. */
  carriedOut: { turn: number; orders: string[] };
};
/** All of it lies open on the table. `card` is null for a Loyal Vizier. */
export type EyrieEvent =
  | { type: 'leaderChosen'; leader: Leader }
  | { type: 'leaderDeposed'; leader: Leader }
  | { type: 'newClutch' }
  | { type: 'orderCarriedOut'; turn: number; column: Column; card: CardId | null }
  | { type: 'turmoil'; column: Column; card: CardId | null };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;

export const initial = (): Own => ({
  leader: null,
  faceDown: [],
  carriedOut: { turn: 0, orders: [] },
});

/** A card can only be in one column, but there is a vizier in two of them. */
export const orderKey = (column: Column, card: CardId | null): string => card ?? `vizier-${column}`;

export function evolve(own: Own, e: EyrieEvent): void {
  switch (e.type) {
    case 'leaderChosen':
      own.leader = e.leader;
      return;
    case 'leaderDeposed':
      own.leader = null;
      own.faceDown.push(e.leader);
      return;
    case 'newClutch':
      own.faceDown = [];
      return;
    case 'orderCarriedOut':
      if (own.carriedOut.turn !== e.turn) own.carriedOut = { turn: e.turn, orders: [] };
      own.carriedOut.orders.push(orderKey(e.column, e.card));
      return;
    case 'turmoil':
      return;
    default:
      e satisfies never;
      throw new Error('unknown Eyrie event');
  }
}

export function redact(e: EyrieEvent): FactionEvent {
  switch (e.type) {
    case 'leaderChosen':
    case 'leaderDeposed':
    case 'newClutch':
    case 'orderCarriedOut':
    case 'turmoil':
      return e;
    default:
      e satisfies never;
      throw new Error('this Eyrie event has no visibility rule');
  }
}
