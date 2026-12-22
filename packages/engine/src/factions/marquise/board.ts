import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inSupply, placesOf } from '../../rules/queries.ts';

export const BUILDINGS = ['sawmill', 'workshop', 'recruiter'] as const;
export type Building = (typeof BUILDINGS)[number];
export const BUILDING_COUNT = 6;

/** Printed on the faction board, from left to right. docs/check lists the same for comparing with a real board. */
export const TRACKS = {
  cost: [0, 1, 2, 3, 3, 4],
  points: {
    sawmill: [0, 1, 2, 3, 4, 5],
    workshop: [0, 2, 2, 3, 4, 5],
    recruiter: [0, 1, 2, 3, 3, 4],
  },
  /** Recruiters built that uncover an extra card. */
  extraDraws: [3, 5],
};

/** Removed buildings go back to the rightmost empty space (Law 21.24), so the empty spaces are always the first. */
export const builtOf = (g: Game, seat: Seat, name: Building): number =>
  BUILDING_COUNT - inSupply(g, seat, name);

/** Law 6.5.4: the leftmost building left on a track, or null if there is none. */
export function nextBuilding(g: Game, seat: Seat, name: Building): { cost: number; points: number } | null {
  const built = builtOf(g, seat, name);
  const cost = TRACKS.cost[built];
  const points = TRACKS.points[name][built];
  return cost === undefined || points === undefined ? null : { cost, points };
}

/** Law 6.6. */
export const drawCount = (g: Game, seat: Seat): number =>
  1 + TRACKS.extraDraws.filter((n) => builtOf(g, seat, 'recruiter') >= n).length;

/** Undefined once it has been removed, which is for good (Law 6.2.2). */
export const keepOf = (g: Game, seat: Seat): ClearingId | undefined => placesOf(g, seat, 'keep')[0];
