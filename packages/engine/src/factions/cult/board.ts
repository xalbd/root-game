import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { buildingsAt, inSupply } from '../../rules/queries.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export const GARDEN_COUNT = 5;

/*
 * Printed on the faction board, from left to right. Transcribed from haunt-roll-fail
 * (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License), root/faction-fanatic.scala. Not yet checked against
 * a physical copy.
 */
export const GARDENS_TRACK = {
  /** Above each space of a track (Law 10.5.3). */
  points: [0, 2, 2, 3, 4],
  /** Gardens of one suit that uncover its draw bonus (Law 10.6.3). */
  extraDraw: 2,
};

export const gardenName = (suit: Suit) => `garden-${suit}` as const;
export const isGarden = (name: string): boolean => SUITS.some((suit) => gardenName(suit) === name);

/** Removed gardens go back to the rightmost empty space (Law 21.24), so the empty spaces are always the first. */
export const gardensOf = (g: Game, seat: Seat, suit: Suit): number =>
  GARDEN_COUNT - inSupply(g, seat, gardenName(suit));
export const hasGarden = (g: Game, seat: Seat, at: ClearingId): boolean =>
  SUITS.some((suit) => buildingsAt(g, at, seat, gardenName(suit)) > 0);

/** Law 10.5.3: what the rightmost empty space is worth. */
export const ritualPoints = (g: Game, seat: Seat, suit: Suit): number =>
  GARDENS_TRACK.points[gardensOf(g, seat, suit) - 1] ?? 0;
/** Law 10.6.3. */
export const drawCount = (g: Game, seat: Seat): number =>
  1 + SUITS.filter((suit) => gardensOf(g, seat, suit) >= GARDENS_TRACK.extraDraw).length;
