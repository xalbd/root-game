import type { MapInfo } from '@root/engine';
import {
  CLEARING,
  FIGURE,
  forestGround,
  forestTokenSpots,
  isInside,
  LABEL_HEIGHT,
  type Layout,
  type Point,
  RULER,
  SIGN,
  SUPPLY,
  signSpot,
  TOKEN,
  TOWER,
  towerSpot,
} from './boardGeometry.ts';

/* Forests are narrow and none has the shape of another, so a camp looks for the best place in its own. */

/** Of a figure in a forest, where there is less room. */
export const CAMP_FIGURE = 20;
const STEP = { x: 40, y: 42 };
const COLUMNS = [3, 2, 1, 4];
/** How far from the letter it may be, and in which steps it looks. */
const REACH = 80;
const EACH = 8;

/** Below a clearing hangs what has changed there. */
const TAG = 22;

interface Box extends Point {
  width: number;
  height: number;
}
export interface CampRoom extends Box {
  /** Of each figure, from the middle of the camp. */
  spots: Point[];
}

/** In rows, around 0,0. */
function rowsOf(count: number, columns: number): CampRoom {
  const rows = Math.ceil(count / columns);
  const spots = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    return { x: ((i % columns) - (inRow - 1) / 2) * STEP.x, y: (row - (rows - 1) / 2) * STEP.y };
  });
  return {
    x: 0,
    y: 0,
    width: (Math.min(count, columns) - 1) * STEP.x + 58,
    height: (rows - 1) * STEP.y + 54,
    spots,
  };
}

const shared = (a: Box, b: Box) =>
  Math.max(0, (a.width + b.width) / 2 - Math.abs(a.x - b.x)) *
  Math.max(0, (a.height + b.height) / 2 - Math.abs(a.y - b.y));

/** Where so many figures have the most room, from the letter of the forest: clear of clearings, tokens and pawns. */
export function campRoom(
  map: MapInfo,
  layout: Layout,
  id: string,
  { figures, tokens, pawns }: { figures: number; tokens: { count: number }[]; pawns: number },
): CampRoom {
  const forest = map.forests.find((f) => f.id === id);
  if (!forest) return rowsOf(figures, 3);
  const letter = layout.forest(forest);
  const ground = forestGround(map, layout, id);
  const taken: Box[] = [
    ...map.clearings.map((c) => {
      const { x, y } = layout.at(c.id);
      const [above, below] = [LABEL_HEIGHT / 2, TAG];
      return {
        x,
        y: y + (below - above) / 2,
        width: CLEARING.width,
        height: CLEARING.height + above + below,
      };
    }),
    ...map.clearings.map((c) => {
      const { x, y } = layout.at(c.id);
      return { ...RULER, x: x + RULER.x, y: y + RULER.y };
    }),
    ...(map.tower ? [{ ...TOWER, ...towerSpot(layout.at(map.tower)) }] : []),
    ...(map.bends ? [] : (map.closed ?? [])).map(([a, b]) => ({
      ...signSpot(layout.at(a), layout.at(b)),
      width: 2 * SIGN,
      height: 2 * SIGN,
    })),
    ...(layout.width < SUPPLY.minWidth
      ? []
      : [{ ...SUPPLY, x: layout.supply.x + SUPPLY.width / 2, y: layout.supply.y + SUPPLY.height / 2 }]),
    ...forestTokenSpots(tokens).map(({ x, y }) => ({
      x: letter.x + x,
      y: letter.y + y,
      width: TOKEN + 6,
      height: TOKEN + 4,
    })),
    ...(pawns > 0 ? [{ ...letter, width: pawns * 2 * FIGURE, height: 2 * FIGURE }] : []),
  ];
  const badness = (box: Box) => {
    const [w, h] = [box.width / 2 - 8, box.height / 2 - 8];
    const rim = [-w, 0, w].flatMap((x) => [-h, 0, h].map((y) => ({ x: box.x + x, y: box.y + y })));
    return (
      taken.reduce((sum, other) => sum + shared(box, other), 0) +
      rim.filter((p) => !isInside(p, ground)).length * 60 +
      Math.hypot(box.x - letter.x, box.y - letter.y)
    );
  };
  let best = rowsOf(figures, 3);
  let least = Number.POSITIVE_INFINITY;
  for (const columns of COLUMNS) {
    const rows = rowsOf(figures, columns);
    for (let x = -REACH; x <= REACH; x += EACH)
      for (let y = -REACH; y <= REACH; y += EACH) {
        const bad = badness({ ...rows, x: letter.x + x, y: letter.y + y });
        if (bad < least) [best, least] = [{ ...rows, x, y }, bad];
      }
  }
  return best;
}
