import { type ClearingId, forestOutline, type MapInfo, type Seat } from '@root/engine';

/** Where everything on the board goes, in SVG units. A clearing is the same size in both layouts. */
export interface Point {
  x: number;
  y: number;
}
export const CLEARING = { width: 160, height: 134, corner: 38 };
/** The label with suit and number sits on the top edge, and sticks out by half of this. */
export const LABEL_HEIGHT = 30;
export const PATH_WIDTH = 18;
export const RIVER_WIDTH = 26;
/** Kept free of trees, for its letter or a pawn. */
export const FOREST_SPOT = 26;
/** The shortest arrow that still looks like one. */
const ARROW = 32;

/** Distance between neighbouring spots, for up to four players side by side. */
const SPOT = 36;
/** From top to bottom: warriors, a row for tokens and pawns, and building slots. */
export const ROWS = { warriors: -28, tokens: 9, slots: 44 };

/** Each seat has a fixed spot in every clearing, so pieces never shuffle around when others come and go. */
export const spotFor = (seat: Seat, seats: number): Point => ({
  x: (seat - (seats - 1) / 2) * SPOT,
  y: ROWS.warriors,
});
export const SLOT = 34;
export const slotSpots = (slots: number): Point[] =>
  Array.from({ length: slots }, (_, i) => ({ x: (i - (slots - 1) / 2) * (SLOT + 9), y: ROWS.slots }));

export const TOKEN = 30;
/** Extra width for the number beside several tokens of a kind. */
const TOKEN_COUNT = 15;
/** Side by side in the middle of their row. */
export function tokenSpots(groups: { count: number }[]): Point[] {
  const widths = groups.map(({ count }) => TOKEN + 3 + (count > 1 ? TOKEN_COUNT : 0));
  let x = -widths.reduce((a, b) => a + b, 0) / 2;
  return widths.map((width) => {
    x += width;
    return { x: x - width + TOKEN / 2 + 1.5, y: ROWS.tokens };
  });
}

export interface Layout {
  width: number;
  height: number;
  /** From the coordinates of the map to those of the board. */
  place: (p: Point) => Point;
  at: (id: ClearingId) => Point;
}

/**
 * Map data is drawn for a landscape board. On a narrow screen the same board is stretched into a portrait one, which
 * keeps every path and forest as it is while leaving text large enough to read.
 */
export function layoutFor(map: MapInfo, narrow: boolean): Layout {
  const stretch = narrow ? { x: 0.56, y: 1.47 } : { x: 1, y: 1 };
  const side = CLEARING.width / 2 + (narrow ? 6 : 12);
  const top = (CLEARING.height + LABEL_HEIGHT) / 2 + 8;
  const bottom = CLEARING.height / 2 + 10;
  const xs = map.clearings.map((c) => c.x);
  const ys = map.clearings.map((c) => c.y);
  const [left, up] = [Math.min(...xs), Math.min(...ys)];
  const place = (p: Point) => ({ x: (p.x - left) * stretch.x + side, y: (p.y - up) * stretch.y + top });
  const end = place({ x: Math.max(...xs), y: Math.max(...ys) });
  return {
    width: end.x + side,
    height: end.y + bottom,
    place,
    at(id) {
      const c = map.clearings.find((x) => x.id === id);
      if (!c) throw new Error(`no clearing ${id} on this map`);
      return place(c);
    },
  };
}

/** From the rim of one clearing to the rim of the other, or a short arrow between two that nearly touch. */
export function between(a: Point, b: Point): [Point, Point] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const [halfWidth, halfHeight] = [CLEARING.width / 2 + 10, (CLEARING.height + LABEL_HEIGHT) / 2 + 8];
  const rim = Math.min(halfWidth / Math.abs(dx), halfHeight / Math.abs(dy));
  const t = Math.min(rim, 0.5 - ARROW / 2 / Math.hypot(dx, dy));
  return [
    { x: a.x + dx * t, y: a.y + dy * t },
    { x: b.x - dx * t, y: b.y - dy * t },
  ];
}

export function distanceToLine(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** From a point to the edge of a clearing, label included. Zero or less is inside. */
export function distanceToClearing(p: Point, c: Point): number {
  const dx = Math.abs(p.x - c.x) - CLEARING.width / 2;
  const dy = Math.max(c.y - (CLEARING.height + LABEL_HEIGHT) / 2 - p.y, p.y - c.y - CLEARING.height / 2);
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
}

/** Places where the river would otherwise run behind a clearing that isn't on it. */
const RIVER_BENDS: Record<string, Record<string, Point>> = {
  autumn: { 'c11-c9': { x: 395, y: 536 } },
};

/** The river as a line of closely spaced points, flowing onto the board and off it again. */
export function riverPoints(map: MapInfo, layout: Layout): Point[] {
  const [first] = map.rivers;
  if (!first) return [];
  const points = [layout.at(first[0])];
  for (const [from, to] of map.rivers) {
    const bend = RIVER_BENDS[map.id]?.[`${from}-${to}`];
    if (bend) points.push(layout.place(bend));
    points.push(layout.at(to));
  }
  const [source, mouth] = [points[0] as Point, points.at(-1) as Point];
  return smooth([{ x: source.x + 60, y: -40 }, ...points, { x: -40, y: mouth.y + 50 }]);
}

const STEPS = 20;
/** A smooth curve through all points (Catmull-Rom). */
function smooth(points: Point[]): Point[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))] as Point;
  const along = (i: number, t: number, axis: 'x' | 'y') => {
    const [p0, p1, p2, p3] = [at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis]];
    const bend = (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3;
    return p1 + ((p2 - p0) * t + bend) / 2;
  };
  return Array.from({ length: (points.length - 1) * STEPS + 1 }, (_, n) => {
    const [i, t] = [Math.floor(n / STEPS), (n % STEPS) / STEPS];
    return { x: along(i, t, 'x'), y: along(i, t, 'y') };
  });
}

/** Where to draw small waves, on alternating sides of the river. */
export const ripples = (river: Point[]): Point[] =>
  river.filter((_, i) => i % 4 === 2).map(({ x, y }, i) => ({ x, y: y + (i % 2 ? 6 : -4) }));

export const forestShapes = (map: MapInfo, layout: Layout) =>
  map.forests.map((f) => ({
    id: f.id,
    at: layout.place(f),
    outline: forestOutline(map, f.id).map(layout.at),
  }));

function isInside(p: Point, outline: Point[]): boolean {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Point;
    const crosses = a.y > p.y !== b.y > p.y;
    if (crosses && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
  });
  return inside;
}

export interface Tree extends Point {
  size: number;
  kind: 'pine' | 'round';
}

/** Always the same number for the same tree, so that the wood never changes. */
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Decoration only: trees wherever there is room, close together in forests and scattered elsewhere. */
export function trees(map: MapInfo, layout: Layout): Tree[] {
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const paths = map.paths.map(([a, b]) => [layout.at(a), layout.at(b)] as const);
  const river = riverPoints(map, layout);
  const forests = forestShapes(map, layout);
  const found: Tree[] = [];
  const [stepX, stepY] = [27, 23];
  for (let row = 0; row * stepY < layout.height; row++) {
    for (let col = 0; col * stepX < layout.width + stepX; col++) {
      const n = row * 101 + col * 3;
      const p = {
        x: (col + (row % 2) / 2) * stepX + (chance(n) - 0.5) * 12,
        y: (row + 0.6) * stepY + (chance(n + 1) - 0.5) * 10,
      };
      const inForest = forests.some((f) => isInside(p, f.outline));
      const grows =
        (inForest || chance(n + 2) < 0.25) &&
        clearings.every((c) => distanceToClearing(p, c) > 16) &&
        paths.every(([a, b]) => distanceToLine(p, a, b) > PATH_WIDTH / 2 + 15) &&
        river.every(
          (b, i) => i === 0 || distanceToLine(p, river[i - 1] as Point, b) > RIVER_WIDTH / 2 + 19,
        ) &&
        forests.every((f) => Math.hypot(p.x - f.at.x, p.y - f.at.y) > FOREST_SPOT + 8);
      if (grows)
        found.push({ ...p, size: 0.85 + chance(n + 4) * 0.4, kind: chance(n + 5) < 0.7 ? 'pine' : 'round' });
    }
  }
  return found;
}
