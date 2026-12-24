import type { ClearingId, LandmarkId, MapInfo } from '@root/engine';
import { CLEARING, type Layout, type Point } from './boardGeometry.ts';
import { landing } from './boardWater.ts';

const SIZES: Record<LandmarkId, { width: number; height: number }> = {
  ferry: { width: 60, height: 45 },
  tower: { width: 35, height: 58 },
  lostcity: { width: 68, height: 46 },
  blackmarket: { width: 60, height: 46 },
  legendaryforge: { width: 62, height: 43 },
  mousehold: { width: 70, height: 45 },
  foxburrow: { width: 72, height: 44 },
  rabbittown: { width: 70, height: 47 },
};
/** How far a piece overlaps the rim of its clearing. There may be buildings at the lower one. */
const OVERLAP = { above: 14, below: 4 };
/** Between the shield of the ruler and the sign of one more suit. */
const ASIDE = 30;
/** The Lost City has all three suits (Law 24.3), so it lies above their signs. */
const ABOVE_SUITS = -14;
/** A clearing further up than this has its landmark below it. */
const UPPER_EDGE = 190;

export interface LandmarkSpot extends Point {
  id: LandmarkId;
  at: ClearingId;
  width: number;
  height: number;
  isBelow: boolean;
}
/** Where the landmarks lie that aren't in a clearing, as the Elder Treetop is. */
export const landmarkSpots = (map: MapInfo, layout: Layout): LandmarkSpot[] =>
  (map.landmarks ?? []).flatMap(({ id, at }) => {
    const size = SIZES[id];
    if (!size) return [];
    const clearing = layout.at(at);
    const isBelow = clearing.y < UPPER_EDGE;
    const overlap = isBelow ? OVERLAP.below : id === 'lostcity' ? ABOVE_SUITS : OVERLAP.above;
    const beside = {
      x: clearing.x + (isBelow || id === 'lostcity' ? 8 : ASIDE),
      y: clearing.y + (isBelow ? 1 : -1) * (CLEARING.height / 2 + size.height / 2 - overlap),
    };
    const water = id === 'ferry' ? landing(at, layout) : undefined;
    return [{ id, at, isBelow, ...size, ...(water ?? beside) }];
  });
