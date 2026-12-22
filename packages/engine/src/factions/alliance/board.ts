import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { inSupply, placesOf, tokensAt } from '../../rules/queries.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export const SYMPATHY_COUNT = 10;

/** Printed on the faction board, from left to right. docs/check lists the same for comparing with a real board. */
export const SYMPATHY_TRACK = {
  cost: [1, 1, 1, 2, 2, 2, 3, 3, 3, 3],
  points: [0, 1, 1, 1, 2, 2, 3, 4, 4, 4],
};

export const baseName = (suit: Suit) => `base-${suit}` as const;
export const isBase = (name: string): boolean => SUITS.some((suit) => baseName(suit) === name);

/** Where the base with this printed suit is, unless it is still on the faction board. */
export const baseOf = (g: Game, seat: Seat, suit: Suit): ClearingId | undefined =>
  placesOf(g, seat, baseName(suit))[0];
export const basesOf = (g: Game, seat: Seat): ClearingId[] =>
  SUITS.flatMap((suit) => baseOf(g, seat, suit) ?? []);

/** Law 8.2.5.2. */
export const sympathetic = (g: Game, seat: Seat): ClearingId[] => placesOf(g, seat, 'sympathy');
export const isSympathetic = (g: Game, seat: Seat, at: ClearingId): boolean =>
  tokensAt(g, at, seat, 'sympathy') > 0;

/** Removed tokens go back to the rightmost empty space (Law 21.24), so the empty spaces are always the first. */
export const placedOf = (g: Game, seat: Seat): number => SYMPATHY_COUNT - inSupply(g, seat, 'sympathy');
/** The next token on the track, or null if all are on the map. */
export function nextSympathy(g: Game, seat: Seat): { cost: number; points: number } | null {
  const placed = placedOf(g, seat);
  const cost = SYMPATHY_TRACK.cost[placed];
  const points = SYMPATHY_TRACK.points[placed];
  return cost === undefined || points === undefined ? null : { cost, points };
}

/** Law 8.6.2: every base on the map uncovers a draw bonus. */
export const drawCount = (g: Game, seat: Seat): number => 1 + basesOf(g, seat).length;
