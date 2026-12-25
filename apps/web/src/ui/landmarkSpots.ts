import type { ClearingId, LandmarkId, MapInfo } from '@root/engine';
import { clearingNumber } from '../lib/names.ts';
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
/** Around each piece, a part of its picture: Safari and Firefox can't draw one around a picture on the map. */
export const EDGE = 3;
/** How far a piece overlaps the rim of its clearing. There may be buildings at the lower one. */
const OVERLAP = { above: 14, below: 4 };
/** Between the shield of the ruler and the sign of one more suit. */
const ASIDE = 30;
/** Up to this wide, one fits there beside any number. */
const NARROW = 40;
/** The Lost City has all three suits (Law 24.3), so it lies above their signs. So do others where a long number leaves no room. */
const ABOVE_SUITS = -14;
/** A clearing further up than this has its landmark below it. */
const UPPER_EDGE = 190;

export interface LandmarkSpot extends Point {
  id: LandmarkId;
  at: ClearingId;
  width: number;
  height: number;
  /** The cards of the Black Market lie to its left and not above it, where the next clearing is close. */
  isRow: boolean;
}
/** Where the landmarks lie that aren't in a clearing, as the Elder Treetop is. */
export const landmarkSpots = (map: MapInfo, layout: Layout): LandmarkSpot[] =>
  (map.landmarks ?? []).flatMap(({ id, at }) => {
    const size = SIZES[id];
    if (!size) return [];
    const clearing = layout.at(at);
    const isBelow = clearing.y < UPPER_EDGE;
    const isHigh = id === 'lostcity' || (size.width > NARROW && clearingNumber(at).length > 1);
    const overlap = isBelow ? OVERLAP.below : isHigh ? ABOVE_SUITS : OVERLAP.above;
    const isRow = id === 'blackmarket' && (isBelow || isHigh);
    const beside = {
      x: clearing.x + (isRow ? 50 : isBelow || id === 'lostcity' ? 8 : ASIDE),
      y: clearing.y + (isBelow ? 1 : -1) * (CLEARING.height / 2 + size.height / 2 - overlap),
    };
    const water = id === 'ferry' ? landing(map, at, layout) : undefined;
    return [{ id, at, isRow, ...size, ...(water ?? beside) }];
  });
