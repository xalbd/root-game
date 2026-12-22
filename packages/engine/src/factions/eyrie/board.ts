import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placesOf } from '../../rules/queries.ts';

/** Printed on the Roosts track. docs/check lists the same for comparing with a real board. */
export const ROOSTS_TRACK = {
  /** Points each Evening with one roost on the map, with two, and so on. */
  points: [0, 1, 2, 3, 4, 4, 5],
  /** Roosts on the map that uncover an extra card. */
  extraDraws: [3, 6],
};

export const roostsOf = (g: Game, seat: Seat): ClearingId[] => placesOf(g, seat, 'roost');

/** Law 7.6.1. */
export const eveningPoints = (g: Game, seat: Seat): number =>
  ROOSTS_TRACK.points[roostsOf(g, seat).length - 1] ?? 0;

/** Law 7.6.2. */
export const drawCount = (g: Game, seat: Seat): number =>
  1 + ROOSTS_TRACK.extraDraws.filter((n) => roostsOf(g, seat).length >= n).length;
