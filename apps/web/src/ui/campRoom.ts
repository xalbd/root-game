import type { MapInfo } from '@root/engine';
import {
  CLEARING,
  clearanceAround,
  forestGround,
  forestLetterSpot,
  forestTokenSpots,
  isInside,
  LABEL_HEIGHT,
  type Layout,
  LETTER,
  type Point,
  pathSpot,
  RULER,
  SIGN,
  SUPPLY,
  TOKEN,
  TOKEN_COUNT,
} from './boardGeometry.ts';
import { landmarkSpots } from './landmarkSpots.ts';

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

/** With a bandit on them. */
type Path = MapInfo['paths'][number];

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

/** What nobody in a forest should stand on or under. */
const obstacles = (map: MapInfo, layout: Layout, watched: Path[]): Box[] => [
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
  ...landmarkSpots(map, layout),
  ...[...(map.bends ? [] : (map.closed ?? [])), ...watched].map((path) => ({
    ...pathSpot(map, layout, path),
    width: 2 * SIGN,
    height: 2 * SIGN,
  })),
  ...(layout.width < SUPPLY.minWidth
    ? []
    : [{ ...SUPPLY, x: layout.supply.x + SUPPLY.width / 2, y: layout.supply.y + SUPPLY.height / 2 }]),
];
/** Of a pawn, with its edge. */
const PAWN = { width: 44, height: 48 };
/** What it costs a pawn to stand with a corner outside of its forest, or with its middle or feet there. */
const [CORNER_OUT, FEET_OUT] = [60, 4000];

/**
 * Where the pawns in a forest stand, from its letter: in sight, and inside the forest if anyhow possible. In a low one
 * they may cover a part of its tokens, rather than seem to stand on a path or in the next forest.
 */
export function pawnSpots(
  map: MapInfo,
  layout: Layout,
  id: string,
  { tokens, pawns }: { tokens: { count: number }[]; pawns: number },
  watched: Path[] = [],
): Point[] {
  const forest = map.forests.find((f) => f.id === id);
  if (!forest || pawns === 0) return [];
  if (tokens.length === 0 && pawns === 1) return [{ x: 0, y: 0 }];
  const letter = layout.forest(forest);
  const ground = forestGround(map, layout, id);
  const clearance = clearanceAround(layout, map, letter);
  const spots = forestTokenSpots(tokens, clearance);
  const mark = forestLetterSpot(spots, clearance);
  const around = obstacles(map, layout, watched);
  const from = ({ x, y }: Point, width: number, height: number): Box => ({
    x: letter.x + x,
    y: letter.y + y,
    width,
    height,
  });
  const own = [
    ...spots.map((p) => from(p, TOKEN, TOKEN)),
    ...spots.flatMap(({ x, y }, i) =>
      (tokens[i]?.count ?? 1) > 1 ? [from({ x: x + TOKEN_COUNT, y }, TOKEN, TOKEN / 2)] : [],
    ),
    ...(mark ? [from(mark, 2 * LETTER, 2 * LETTER)] : []),
  ];
  const isOut = (p: Point) => !isInside(p, ground);
  const badness = (p: Point) => {
    const box = from(p, PAWN.width, PAWN.height);
    const [w, h] = [PAWN.width / 2 - 6, PAWN.height / 2 - 4];
    const corners = [-w, w].flatMap((x) => [-h, h].map((y) => ({ x: box.x + x, y: box.y + y })));
    return (
      // Clearings and signs hide the pawn, and the pawn hides the others.
      3 * around.reduce((sum, other) => sum + shared(box, other), 0) +
      // A half of each of two relics is better hidden than all of one.
      own.reduce((sum, other) => sum + (3 * shared(box, other) ** 2) / (other.width * other.height), 0) +
      corners.filter(isOut).length * CORNER_OUT +
      [box, { x: box.x, y: box.y + h }].filter(isOut).length * FEET_OUT +
      Math.hypot(p.x, p.y)
    );
  };
  const steps = Array.from({ length: (2 * REACH) / EACH + 1 }, (_, i) => i * EACH - REACH);
  const places = steps.flatMap((x) => steps.map((y) => ({ x, y })));
  // One after the other, each clear of those before it.
  return Array.from({ length: pawns }, () => {
    const { p } = places
      .map((p) => ({ p, bad: badness(p) }))
      .reduce((best, x) => (x.bad < best.bad ? x : best));
    own.push(from(p, PAWN.width, PAWN.height));
    return p;
  });
}

/** Where so many figures have the most room, from the letter of the forest: clear of clearings, tokens and pawns. */
export function campRoom(
  map: MapInfo,
  layout: Layout,
  id: string,
  { figures, tokens, pawns }: { figures: number; tokens: { count: number }[]; pawns: number },
  watched: Path[] = [],
): CampRoom {
  const forest = map.forests.find((f) => f.id === id);
  if (!forest) return rowsOf(figures, 3);
  const letter = layout.forest(forest);
  const ground = forestGround(map, layout, id);
  const standing = pawnSpots(map, layout, id, { tokens, pawns }, watched);
  const taken: Box[] = [
    ...obstacles(map, layout, watched),
    ...forestTokenSpots(tokens, clearanceAround(layout, map, letter)).map(({ x, y }) => ({
      x: letter.x + x,
      y: letter.y + y,
      width: TOKEN + 6,
      height: TOKEN + 4,
    })),
    ...standing.map((p) => ({ ...PAWN, x: letter.x + p.x, y: letter.y + p.y })),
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
