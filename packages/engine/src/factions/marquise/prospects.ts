import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { canPlace, ruledBy } from '../../rules/queries.ts';
import { BUILDINGS, builtOf, drawCount, nextBuilding } from './board.ts';
import { woodFor } from './build.ts';
import { sum } from './spread.ts';

const PER_CARD = 0.3;
const PER_SAWMILL = 0.35;
/** For every point that the next building scores, once there is enough wood for it. */
const NEXT_BUILDING = 0.6;
const NO_SITE = 1.5;

/** The Marquise lives on wood, and on places to build with it. */
export function prospects(g: Game, seat: Seat, rounds: number): number {
  const sites = ruledBy(g, seat).filter((at) => BUILDINGS.some((name) => canPlace(g, seat, name, at)));
  const wood = Math.max(0, ...sites.map((at) => sum(woodFor(g, seat, at))));
  const sawmills = builtOf(g, seat, 'sawmill');
  const next = BUILDINGS.map((name) => {
    const { cost, points } = nextBuilding(g, seat, name) ?? { cost: 0, points: 0 };
    // Next turn's wood counts as well.
    return cost <= wood + sawmills ? points : 0;
  });
  return (
    rounds * (PER_CARD * (drawCount(g, seat) - 1) + PER_SAWMILL * Math.min(sawmills, 4)) +
    (sites.length > 0 ? NEXT_BUILDING * Math.max(...next) : -NO_SITE)
  );
}
