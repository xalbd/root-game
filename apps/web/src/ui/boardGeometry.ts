import {
  type ClearingId,
  type ClearingView,
  forestOutline,
  type Location,
  type MapInfo,
  type PlayerView,
  type Seat,
  type Suit,
} from '@root/engine';
import { thingOf } from '../lib/choose.ts';

/** Where everything on the board goes, in SVG units. A clearing is the same size in both layouts. */
export interface Point {
  x: number;
  y: number;
}
export const CLEARING = { width: 186, height: 160 };
/** The label with suit and number sits on the top edge, and sticks out by half of this. */
export const LABEL_HEIGHT = 34;
export const PATH_WIDTH = 18;
export const RIVER_WIDTH = 26;
/** Kept free of trees, for its letter or a pawn. */
export const FOREST_SPOT = 26;
/** The shortest arrow that still looks like one. */
const ARROW = 32;

/** Of a warrior or a pawn. */
export const FIGURE = 24;
/** Between neighbouring spots. There is room for four within the rim. */
export const SPOT = 39;
/** From top to bottom: warriors and pawns, tokens, and building slots. */
export const ROWS = { warriors: -36, tokens: 10, slots: 50 };

export const armiesOf = (view: PlayerView): Seat[] => view.seats.map((s) => s.seat);
/** Who stands in a clearing, and how many of them. A pawn is one, on the spot of its player. */
export function standingIn(view: PlayerView, { id, warriors }: ClearingView): Record<Seat, number> {
  const pawns = pawnsAt(view, id);
  return Object.fromEntries(
    armiesOf(view).map((seat) => [seat, (warriors[seat] ?? 0) + (pawns.includes(seat) ? 1 : 0)]),
  );
}
export const pawnsAt = (view: PlayerView, id: ClearingId): Seat[] =>
  armiesOf(view).filter((seat) => {
    const at = view.pawns[seat];
    return at?.at === 'clearing' && at.clearing === id;
  });
/** Each army has a fixed spot in every clearing, so pieces never shuffle around when others come and go. */
export const spotFor = (seat: Seat, all: Seat[]): Point => ({
  x: (all.indexOf(seat) - (all.length - 1) / 2) * SPOT,
  y: ROWS.warriors,
});

/** Up to this many are told apart at a glance. More stand in a crowd with a number on it. */
const APART = 3;
/** How far from the middle of a clearing they may stand. */
const EDGE = 1.5 * SPOT;
/**
 * Where the others of a small army stand beside its first figure, as on a real board, if there is room for all of them.
 * The first one never moves, whoever comes or goes. Armies that aren't in the result are drawn as a crowd.
 */
export function besideFirst(warriors: Record<Seat, number | undefined>, all: Seat[]): Map<Seat, number[]> {
  const here = all.filter((seat) => (warriors[seat] ?? 0) > 0);
  const taken = here.map((seat) => spotFor(seat, all).x);
  const result = new Map<Seat, number[]>();
  for (const seat of here) {
    const { x } = spotFor(seat, all);
    const inward = x > 0 ? -1 : 1;
    const others: number[] = [];
    for (const way of [inward, 2 * inward, -inward, -2 * inward]) {
      const spot = x + way * SPOT;
      const isFree = Math.abs(spot) <= EDGE && !taken.includes(spot);
      if (isFree && others.length < (warriors[seat] ?? 0) - 1) {
        others.push(way * SPOT);
        taken.push(spot);
      }
    }
    if (warriors[seat] === others.length + 1 && others.length < APART) result.set(seat, others);
    else taken.splice(taken.length - others.length, others.length);
  }
  return result;
}

/** Where a warrior stands from the first of its army. Row 0 is in front, and those behind look between its figures. */
export interface Place {
  x: number;
  row: number;
}
/** Everyone past this many is only in the number: the clearing is full by then. */
const RANKED = 9;
/**
 * The others of an army that is too large to tell apart, in rows over the free spots beside its first figure, so that
 * ten warriors look like more than four. The largest army chooses first. One without a free spot isn't in the result.
 */
export function ranksOf(warriors: Record<Seat, number | undefined>, all: Seat[]): Map<Seat, Place[]> {
  const apart = besideFirst(warriors, all);
  const here = all.filter((seat) => (warriors[seat] ?? 0) > 0);
  const taken = here.flatMap((seat) => [0, ...(apart.get(seat) ?? [])].map((x) => x + spotFor(seat, all).x));
  const result = new Map<Seat, Place[]>();
  for (const seat of here.toSorted((a, b) => (warriors[b] ?? 0) - (warriors[a] ?? 0))) {
    const n = Math.min(warriors[seat] ?? 0, RANKED);
    if (apart.has(seat)) continue;
    const { x } = spotFor(seat, all);
    const front = [0];
    for (const way of x > 0 ? [-1, 1] : [1, -1]) {
      for (let i = 1; front.length < Math.min(n, APART); i++) {
        const spot = x + way * i * SPOT;
        if (Math.abs(spot) > EDGE || taken.includes(spot)) break;
        front.push(way * i * SPOT);
        taken.push(spot);
      }
    }
    if (front.length === 1) continue;
    const between = front
      .toSorted((a, b) => a - b)
      .slice(1)
      .map((right) => right - SPOT / 2);
    const places = [front, between, front].flatMap((xs, row) => xs.map((x) => ({ x, row })));
    result.set(seat, places.slice(1, n));
  }
  return result;
}
/** The warriors with names of their own that a player has here. They are among the warriors, and take the first places. */
export function championsIn(view: PlayerView, seat: Seat, at: Location): string[] {
  const all = view.seats.find((s) => s.seat === seat)?.champions ?? [];
  return all.filter((x) => x.at && thingOf(x.at) === thingOf(at)).map((x) => x.name);
}

/** Where each of an army's figures stands, from the spot of its first. */
export interface Stand {
  champions: { name: string; x: number }[];
  /** The others, or null for a crowd that is drawn as one figure with more behind it. */
  places: Place[] | null;
  /** Where that crowd stands: behind the champions, a little to the side. */
  aside: number;
  /** Where the number of the others goes. Null if each of them can be seen. */
  number: number | null;
}
/** How far those stand apart that have no spot of their own. */
const CLOSE = 19;
/** `lean` is the side where there is room: 1 is right. */
export function standOf(
  names: string[],
  lean: number,
  apart: number[] | undefined,
  ranks: Place[] | undefined,
): Stand {
  const all = apart?.map((x) => ({ x, row: 0 })) ?? ranks;
  const places = all && [{ x: 0, row: 0 }, ...all];
  const inFront = places?.filter((p) => p.row === 0).length ?? 0;
  if (!places || inFront < names.length) {
    const aside = lean * CLOSE * names.length;
    return {
      champions: names.map((name, i) => ({ name, x: i && lean * CLOSE * i })),
      places: null,
      aside,
      number: aside,
    };
  }
  const rest = places.slice(names.length);
  const front = (rest.some((p) => p.row === 0) ? rest : places).filter((p) => p.row === 0).map((p) => p.x);
  return {
    champions: names.map((name, i) => ({ name, x: places[i]?.x ?? 0 })),
    places: rest,
    aside: 0,
    number: apart ? null : (Math.min(...front) + Math.max(...front)) / 2,
  };
}

export const SLOT = 40;
export const slotSpots = (slots: number): Point[] =>
  Array.from({ length: slots }, (_, i) => ({ x: (i - (slots - 1) / 2) * (SLOT + 7), y: ROWS.slots }));

export const TOKEN = 40;
/** Extra width for the number beside several tokens of a kind. */
const TOKEN_COUNT = 23;
/** Side by side in the middle of their row. */
export function tokenSpots(groups: { count: number }[]): Point[] {
  const widths = groups.map(({ count }) => TOKEN + 3 + (count > 1 ? TOKEN_COUNT : 0));
  let x = -widths.reduce((a, b) => a + b, 0) / 2;
  return widths.map((width) => {
    x += width;
    return { x: x - width + TOKEN / 2 + 1.5, y: ROWS.tokens };
  });
}

/** Forests are narrow, so there they lie below each other, and in two columns from the third on. */
export function forestTokenSpots(groups: { count: number }[]): Point[] {
  const { length } = groups;
  const columns = length > 2 ? 2 : 1;
  const rows = Math.ceil(length / columns);
  // Room for a number at the right.
  const left = columns > 1 ? 18 : groups.some((g) => g.count > 1) ? 8 : 0;
  return Array.from({ length }, (_, i) => ({
    x: ((i % columns) - (columns - 1) / 2) * (TOKEN + TOKEN_COUNT) - left,
    y: (Math.floor(i / columns) - (rows - 1) / 2) * (TOKEN + 2),
  }));
}

/** Whoever camps in a forest: each player's warriors, those with names of their own apart from the others. */
export interface Camp {
  seat: Seat;
  champions: string[];
  /** The others. */
  rest: number;
}
export const campsIn = (view: PlayerView, forest: string): Camp[] =>
  view.seats.flatMap(({ seat }) => {
    const all = view.camps?.[forest]?.[seat] ?? 0;
    const champions = championsIn(view, seat, { at: 'forest', forest });
    return all > 0 ? [{ seat, champions, rest: all - champions.length }] : [];
  });
/** A clearing that isn't on the map, such as the Burrow (Law 12.2.2): lower than the others, for a single army. */
export const OFF_MAP = { width: 196, height: 68 };
/** Where its army stands, clear of its name. */
export const OFF_MAP_ARMY = { x: 28, y: 1 };
/** Where there is room for it between the clearings, on the finished board. */
const OFF_MAP_SPOTS: Record<string, { wide: Point; narrow: Point }> = {
  autumn: { wide: { x: 795, y: 731 }, narrow: { x: 488, y: 1118 } },
};

export interface Layout {
  width: number;
  height: number;
  /** From the coordinates of the map to those of the board. */
  place: (p: Point) => Point;
  /** The letter of a forest, or the pawn in it. */
  forest: (f: MapInfo['forests'][number]) => Point;
  at: (id: ClearingId) => Point;
  /** Whether it is on the map, or only drawn beside its clearings. */
  isOnMap: (id: ClearingId) => boolean;
}

/** Where forests have the most room on a narrow screen. */
const NARROW_FORESTS: Record<string, Record<string, Point>> = {
  autumn: {
    A: { x: 376, y: 136 },
    B: { x: 180, y: 276 },
    D: { x: 188, y: 496 },
    E: { x: 668, y: 480 },
    F: { x: 908, y: 480 },
    G: { x: 400, y: 548 },
  },
};

/**
 * Map data is drawn for a landscape board. On a narrow screen the same board is stretched into a portrait one, which
 * keeps every path and forest as it is while leaving text large enough to read.
 */
export function layoutFor(map: MapInfo, narrow: boolean): Layout {
  const stretch = narrow ? { x: 0.65, y: 1.7 } : { x: 1, y: 1 };
  const side = CLEARING.width / 2 + (narrow ? 6 : 16);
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
    forest: (f) => place((narrow && NARROW_FORESTS[map.id]?.[f.id]) || f),
    at(id) {
      const c = map.clearings.find((x) => x.id === id);
      if (c) return place(c);
      const spot = OFF_MAP_SPOTS[map.id]?.[narrow ? 'narrow' : 'wide'];
      if (!spot) throw new Error(`no room for ${id} on this map`);
      return spot;
    },
    isOnMap: (id) => map.clearings.some((c) => c.id === id),
  };
}

/** From the rim of one clearing to the rim of the other, or a short arrow between two that nearly touch. */
export function between(a: Point, b: Point): [Point, Point] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(rimOn(dx, dy), 0.5 - ARROW / 2 / Math.hypot(dx, dy));
  return [
    { x: a.x + dx * t, y: a.y + dy * t },
    { x: b.x - dx * t, y: b.y - dy * t },
  ];
}

/** The same from or to a forest, which has no rim. Its end is on the spot of the pawn. */
export function besideForest(forest: Point, clearing: Point): [Point, Point] {
  const [dx, dy] = [clearing.x - forest.x, clearing.y - forest.y];
  const t = Math.max(0, 1 - rimOn(dx, dy));
  return [forest, { x: forest.x + dx * t, y: forest.y + dy * t }];
}

/** How far along this line from the middle of a clearing its rim is, as a part of the whole. */
function rimOn(dx: number, dy: number): number {
  const [halfWidth, halfHeight] = [CLEARING.width / 2 + 10, (CLEARING.height + LABEL_HEIGHT) / 2 + 8];
  return Math.min(halfWidth / Math.abs(dx), halfHeight / Math.abs(dy));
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

/** How far the woodland goes on around the board, for a screen of another shape. */
const OUTSIDE = 720;

/** The items left to craft, between the first two clearings and above the path. A narrow map has no room for them. */
export const SUPPLY = { x: 222, y: 7, step: 43, width: 7 * 43, height: 2 * 43, minWidth: 1000 };

/** Places where the river would otherwise run behind a clearing that isn't on it. */
const RIVER_BENDS: Record<string, Record<string, Point>> = {
  autumn: { 'c11-c9': { x: 390, y: 528 } },
};

/**
 * Where the river ends, in map coordinates: the shore in the lower left corner of the printed map, from a bay between
 * two clearings at the left edge to another one at the lower edge.
 */
const SHORES: Record<string, Point[]> = {
  autumn: [
    { x: -30, y: 452 },
    { x: 18, y: 466 },
    { x: 46, y: 498 },
    { x: 40, y: 535 },
    { x: 14, y: 566 },
    { x: 60, y: 610 },
    { x: 110, y: 690 },
    { x: 180, y: 706 },
    { x: 222, y: 690 },
    { x: 256, y: 704 },
    { x: 270, y: 735 },
  ],
};

/** Still water with bays, or nothing on a map without a shore. It goes on around the board. */
export function lakePoints(map: MapInfo, layout: Layout): Point[] {
  const shore = SHORES[map.id]?.map(layout.place);
  if (!shore) return [];
  const [first, last] = [shore[0] as Point, shore.at(-1) as Point];
  return [
    { x: -OUTSIDE, y: first.y - 120 },
    ...smooth([{ x: -160, y: first.y - 40 }, ...shore, { x: last.x + 40, y: layout.height + 160 }]),
    { x: last.x + 120, y: layout.height + OUTSIDE },
    { x: -OUTSIDE, y: layout.height + OUTSIDE },
  ];
}

/** How far it swings to each side of its course, and after how long it does so again. */
const WINDING = { by: 8, every: 150 };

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
  const course = smooth([
    { x: source.x + 140, y: -OUTSIDE },
    { x: source.x + 60, y: -40 },
    ...points,
    { x: -40, y: mouth.y + 50 },
    { x: -OUTSIDE, y: mouth.y + 190 },
  ]);
  return beside(course, (along) => WINDING.by * Math.sin((along / WINDING.every) * 2 * Math.PI));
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

/** A line at some distance to the right of another one, which may change along the way. */
export function beside(points: Point[], distance: (along: number) => number): Point[] {
  let along = 0;
  return points.map((p, i) => {
    const [before, after] = [points[i - 1] ?? p, points[i + 1] ?? p];
    along += Math.hypot(p.x - before.x, p.y - before.y);
    const [dx, dy] = [after.x - before.x, after.y - before.y];
    const d = distance(along) / (Math.hypot(dx, dy) || 1);
    return { x: p.x - dy * d, y: p.y + dx * d };
  });
}

/** A line through these points, as SVG has it. */
export const line = (points: Point[]) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;

export const forestShapes = (map: MapInfo, layout: Layout) =>
  map.forests.map((f) => ({
    id: f.id,
    at: layout.forest(f),
    outline: forestOutline(map, f.id).map(layout.at),
  }));

/** A forest without the paths along its edge, on both sides of any river. Its corners are under the clearings. */
export function forestGround(map: MapInfo, layout: Layout, id: string): Point[] {
  const outline = forestOutline(map, id).map(layout.at);
  const next = (i: number) => outline[(i + 1) % outline.length] as Point;
  const area = outline.reduce((n, p, i) => n + p.x * next(i).y - next(i).x * p.y, 0);
  const inwards = (Math.sign(area) * (PATH_WIDTH + 14)) / 2;
  const sides = outline.map((p, i) => {
    const [dx, dy] = [next(i).x - p.x, next(i).y - p.y];
    const length = Math.hypot(dx, dy);
    return { x: p.x - (dy / length) * inwards, y: p.y + (dx / length) * inwards, dx, dy };
  });
  // Where each side, moved inwards, meets the one before it.
  return sides.map((b, i) => {
    const a = sides.at(i - 1) as typeof b;
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx);
    return { x: a.x + a.dx * t, y: a.y + a.dy * t };
  });
}

export function isInside(p: Point, outline: Point[]): boolean {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Point;
    const crosses = a.y > p.y !== b.y > p.y;
    if (crosses && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
  });
  return inside;
}

/** Always the same number for the same tree, so that the wood never changes. */
export const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const RIM_POINTS = 28;
/** How square a clearing is. 2 would be an ellipse, which leaves no room for the outer building slots. */
const SQUARENESS = 4.5;

/** The rim of a clearing around 0,0: a trodden patch of earth, never larger than its box and never quite regular. */
export function clearingRim(id: ClearingId, grow = 0): string {
  const seed = [...id].reduce((n, letter) => n * 31 + letter.charCodeAt(0), 7) % 997;
  const reach = (axis: number, half: number) =>
    Math.sign(axis) * Math.abs(axis) ** (2 / SQUARENESS) * (half + grow);
  const points = Array.from({ length: RIM_POINTS }, (_, i) => {
    const angle = (i / RIM_POINTS) * 2 * Math.PI;
    const inwards = 1 - chance(seed + i) * 0.035;
    return {
      x: reach(Math.cos(angle), CLEARING.width / 2) * inwards,
      y: reach(Math.sin(angle), CLEARING.height / 2) * inwards,
    };
  });
  const middle = (a: Point, b: Point) => `${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
  const next = (i: number) => points[(i + 1) % RIM_POINTS] as Point;
  const curves = points.map((p, i) => `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${middle(p, next(i))}`);
  return `M${middle(points.at(-1) as Point, points[0] as Point)}${curves.join('')}z`;
}

/** The same for one that isn't on the map: the mouth of a tunnel, flat below. */
export function offMapRim(grow = 0): string {
  const [x, y] = [OFF_MAP.width / 2 + grow, OFF_MAP.height / 2 + grow];
  const [top, low] = [30 + grow / 2, 12 + grow / 2];
  return `M${-x} ${y - low}V${top - y}Q${-x} ${-y} ${top - x} ${-y}H${x - top}Q${x} ${-y} ${x} ${top - y}V${y - low}Q${x} ${y} ${x - low} ${y}H${low - x}Q${-x} ${y} ${-x} ${y - low}z`;
}

/** White stones along a path, up to three side by side. */
export function pebbles(a: Point, b: Point): Point[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  return Array.from({ length: Math.floor(length / 4.6) }, (_, i) => {
    const seed = a.x + b.y + i * 7;
    const along = (i + 0.5 + (chance(seed) - 0.5) * 0.7) * 4.6;
    const aside = ((i % 3) - 1) * 3.4 + (chance(seed + 1) - 0.5) * 2.4;
    return { x: a.x + dx * along - dy * aside, y: a.y + dy * along + dx * aside };
  });
}

export interface Tree extends Point {
  size: number;
}

/** What keeps trees away: paths and water. */
function openGround(map: MapInfo, layout: Layout) {
  const paths = map.paths.map(([a, b]) => [layout.at(a), layout.at(b)] as const);
  const river = riverPoints(map, layout);
  const lake = lakePoints(map, layout);
  return (p: Point, room: number) =>
    !isInside(p, lake) &&
    lake.every((b, i) => i === 0 || distanceToLine(p, lake[i - 1] as Point, b) > room) &&
    paths.every(([a, b]) => distanceToLine(p, a, b) > PATH_WIDTH / 2 + room) &&
    river.every((b, i) => i === 0 || distanceToLine(p, river[i - 1] as Point, b) > RIVER_WIDTH / 2 + room);
}

/** Outside of the forests, woods and bare earth take turns, as on the printed map. */
const isWooded = ({ x, y }: Point) =>
  Math.sin(x / 41 + Math.sin(y / 67) * 1.7) + Math.sin(y / 33 + Math.sin(x / 83) * 2) > -0.15;

/** Decoration only: pines close together in the forests, and in clumps elsewhere. By row. */
export function pines(map: MapInfo, layout: Layout): Tree[][] {
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const isOpen = openGround(map, layout);
  const forests = forestShapes(map, layout);
  const [stepX, stepY] = [12.5, 10];
  return Array.from({ length: Math.ceil(layout.height / stepY) + 1 }, (_, row) =>
    Array.from({ length: Math.ceil(layout.width / stepX) + 1 }, (_, col) => {
      const n = row * 211 + col * 3;
      return {
        x: (col + (row % 2) / 2) * stepX + (chance(n) - 0.5) * 8,
        y: (row + 0.6) * stepY + (chance(n + 1) - 0.5) * 7,
        size: 0.8 + chance(n + 2) * 0.45,
      };
    }).filter(
      (p) =>
        (isWooded(p) || forests.some((f) => isInside(p, f.outline))) &&
        clearings.every((c) => distanceToClearing(p, c) > 27) &&
        isOpen(p, 13) &&
        forests.every((f) => Math.hypot(p.x - f.at.x, p.y - f.at.y) > FOREST_SPOT + 4),
    ),
  );
}

export const GROVE = { width: 340, height: 240 };
/** A piece of woodland to repeat around the board. */
export const grovePines = (): Tree[] =>
  Array.from({ length: 24 * 26 }, (_, i) => ({
    x: ((i % 26) + (Math.floor(i / 26) % 2) / 2 + chance(i * 3) * 0.6) * 13,
    y: (Math.floor(i / 26) + 0.6 + chance(i * 3 + 1) * 0.5) * 10,
    size: 0.8 + chance(i * 3 + 2) * 0.45,
  })).filter(({ x, y }) => {
    // The same at opposite edges, so that one piece runs into the next.
    const [across, down] = [(x / GROVE.width) * 2 * Math.PI, (y / GROVE.height) * 2 * Math.PI];
    return Math.sin(2 * across + Math.sin(down) * 1.5) + Math.sin(2 * down + Math.sin(across) * 2) > 0.35;
  });

/** Where the pieces of woodland go: everywhere around the board, but not on it. */
export function groves({ width, height }: Layout): Point[] {
  const places: Point[] = [];
  const [cols, rows] = [Math.ceil(OUTSIDE / GROVE.width), Math.ceil(OUTSIDE / GROVE.height)];
  for (let y = -rows * GROVE.height; y < height + OUTSIDE; y += GROVE.height)
    for (let i = 1; i <= cols; i++)
      places.push({ x: -i * GROVE.width, y }, { x: width + (i - 1) * GROVE.width, y });
  for (let i = 0; i * GROVE.width < width; i++)
    for (let j = 1; j <= rows; j++)
      places.push(
        { x: i * GROVE.width, y: -j * GROVE.height },
        { x: i * GROVE.width, y: height + (j - 1) * GROVE.height },
      );
  return places;
}

/** The left end of each cliff on the printed map, in map coordinates. They run off the edge of the board. */
const CLIFFS: Record<string, Point[]> = {
  autumn: [
    { x: 1018, y: 280 },
    { x: 1016, y: 522 },
  ],
};
export const CLIFF = { width: 170, up: 46, down: 40 };
export const cliffs = (map: MapInfo, layout: Layout): Point[] => (CLIFFS[map.id] ?? []).map(layout.place);
/** Whether something there would stand on the cliff. */
export const isOnCliff = (p: Point, cliff: Point, room = 0) =>
  p.x > cliff.x - room &&
  p.x < cliff.x + CLIFF.width + room &&
  p.y > cliff.y - CLIFF.up - room &&
  p.y < cliff.y + CLIFF.down + room;

/** Crags along the edge of the board, as on the printed one. Never in a forest, whose shape matters. */
export function rocks(map: MapInfo, layout: Layout): Tree[] {
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const isOpen = openGround(map, layout);
  const forests = forestShapes(map, layout);
  const steep = cliffs(map, layout);
  const step = 46;
  const [cols, rows] = [Math.ceil(layout.width / step), Math.ceil(layout.height / step)];
  const found: Tree[] = [];
  for (let i = 0; i <= cols * rows; i++) {
    const p = {
      x: ((i % cols) + chance(i * 5)) * step,
      y: (Math.floor(i / cols) + chance(i * 5 + 1)) * step,
      size: 0.75 + chance(i * 5 + 2) * 0.6,
    };
    const isFree =
      clearings.every((c) => distanceToClearing(p, c) > 38) &&
      isOpen(p, 26) &&
      !steep.some((c) => isOnCliff(p, c, 25)) &&
      !forests.some((f) => isInside(p, f.outline)) &&
      found.every((r) => Math.hypot(p.x - r.x, p.y - r.y) > 70);
    if (isFree) found.push(p);
  }
  return found.sort((a, b) => a.y - b.y);
}

/** A few trees that have turned, deep in the forests. */
export function turnedTrees(map: MapInfo, layout: Layout): (Tree & { suit: Suit })[] {
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const suits: Suit[] = ['fox', 'mouse', 'rabbit'];
  return pines(map, layout)
    .flat()
    .filter((p) => chance(p.y * 7) < 0.03 && clearings.every((c) => distanceToClearing(p, c) > 45))
    .map((p, i) => ({ ...p, size: 0.6, suit: suits[i % suits.length] as Suit }));
}

/** The trees around a clearing, which have the colour of its suit. */
export function rimTrees(map: MapInfo, layout: Layout): (Tree & { suit: Suit })[] {
  const clearings = map.clearings.map((c) => ({ id: c.id, ...layout.at(c.id) }));
  const isOpen = openGround(map, layout);
  const spots = map.forests.map(layout.forest);
  const [halfWidth, halfHeight] = [CLEARING.width / 2 + 5, CLEARING.height / 2 + 5];
  const count = 24;
  return map.clearings.flatMap(({ id, suit }, k) => {
    const c = layout.at(id);
    return Array.from({ length: count }, (_, i) => {
      const n = k * 101 + i * 3;
      const angle = ((i + chance(n) * 0.6) / count) * 2 * Math.PI;
      const round = (axis: number, half: number) => Math.sign(axis) * Math.abs(axis) ** 0.5 * half;
      const out = chance(n + 1) * 9;
      return {
        x: c.x + round(Math.cos(angle), halfWidth + out),
        y: c.y + round(Math.sin(angle), halfHeight + out),
        size: 0.85 + chance(n + 2) * 0.5,
        suit,
      };
    })
      .filter(
        (p) =>
          isOpen(p, 9) &&
          spots.every((f) => Math.hypot(p.x - f.x, p.y - f.y) > FOREST_SPOT) &&
          clearings.every((other) => other.id === id || distanceToClearing(p, other) > 12),
      )
      .sort((a, b) => a.y - b.y);
  });
}
