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
import { seatsOf } from '../lib/seats.ts';
import { lakePoints, riverCourses } from './boardWater.ts';
import type { Point } from './curves.ts';

export { beside, line, type Point } from './curves.ts';

/** Where everything on the board goes, in SVG units. A clearing is the same size in both layouts. */
export const CLEARING = { width: 186, height: 160 };
/** The label with suit and number sits on the top edge, and sticks out by half of this. */
export const LABEL_HEIGHT = 34;
/** The shield of the ruler at the top right corner, from the middle of a clearing. */
export const RULER = { x: CLEARING.width / 2 - 5, y: -CLEARING.height / 2 - 3, width: 41, height: 54 };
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

/** Who stands in a clearing, and how many of them. A pawn is one, on the spot of its player. */
export function standingIn(view: PlayerView, { id, warriors }: ClearingView): Record<Seat, number> {
  const pawns = pawnsAt(view, id);
  return Object.fromEntries(
    seatsOf(view).map((seat) => [seat, (warriors[seat] ?? 0) + (pawns.includes(seat) ? 1 : 0)]),
  );
}
export const pawnsAt = (view: PlayerView, id: ClearingId): Seat[] =>
  seatsOf(view).filter((seat) => {
    const at = view.pawns[seat];
    return at?.at === 'clearing' && at.clearing === id;
  });
/** How many armies have a spot each, side by side. */
const ABREAST = 4;
/**
 * Who has which spot of a clearing, from left to right: a negative number is a free one. Up to four armies in the game
 * have fixed ones, so pieces never shuffle around when others come and go. With hirelings there can be more. Then the
 * players keep theirs, and the others take what is free. Only where more than four stand do they move together.
 * `also` is somebody who has just left, or is on the way.
 */
export function lineUp(view: PlayerView, clearing: ClearingView | undefined, also?: Seat): Seat[] {
  const all = seatsOf(view);
  if (all.length <= ABREAST) return all;
  const standing = clearing ? standingIn(view, clearing) : {};
  const here = all.filter((seat) => seat === also || (standing[seat] ?? 0) > 0);
  if (here.length > ABREAST) return here;
  const row = Array.from({ length: ABREAST }, (_, i) => (here.includes(i) ? i : -1 - i));
  // First where no player has a spot.
  const free = row.flatMap((seat, i) => (seat < 0 ? [i] : [])).toSorted((a, b) => b - a);
  for (const seat of here) if (seat >= ABREAST || !row.includes(seat)) row[free.shift() ?? 0] = seat;
  return row;
}
export const spotFor = (seat: Seat, all: Seat[]): Point => ({
  x:
    (all.indexOf(seat) - (all.length - 1) / 2) *
    (all.length > ABREAST ? (3 * SPOT) / (all.length - 1) : SPOT),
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
    // Never beyond another army, or one would look like two.
    for (const way of [inward, -inward]) {
      for (let i = 1; others.length < Math.min(APART, warriors[seat] ?? 0) - 1; i++) {
        const spot = x + way * i * SPOT;
        if (all.length > ABREAST || Math.abs(spot) > EDGE || taken.includes(spot)) break;
        others.push(way * i * SPOT);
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
        if (all.length > ABREAST || Math.abs(spot) > EDGE || taken.includes(spot)) break;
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
export const TOKEN_COUNT = 23;
/** How many tokens of a kind are drawn at most. A number says how many there are. */
export const PILE = 3;
const besides = (count: number) => Math.min(count, PILE) - 1;
/** How far each token of a kind lies from the one before: in a tight pile, and at most, where all their pictures show. */
export const TIGHT = 10;
const LOOSE = 28;
/** How wide a row of tokens can be without leaving the clearing. */
const TOKEN_ROW = 136;
/** Side by side in the middle of their row. Several of a kind are spread out as far as there is room. */
export function tokenSpots(groups: { count: number }[]): (Point & { step: number })[] {
  const widthsAt = (step: number) =>
    groups.map(({ count }) => TOKEN + 3 + (count > 1 ? Math.max(TOKEN_COUNT, besides(count) * step + 8) : 0));
  const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  const spare = TOKEN_ROW - sum(widthsAt(TIGHT));
  const more = spare / Math.max(1, sum(groups.map(({ count }) => besides(count))));
  const step = Math.min(LOOSE, TIGHT + Math.max(0, more));
  const widths = widthsAt(step);
  let x = -sum(widths) / 2;
  return widths.map((width) => {
    x += width;
    return { x: x - width + TOKEN / 2 + 1.5, y: ROWS.tokens, step };
  });
}

/** How far a point is from what lies around a forest: clearings, shields, closed paths' signs, and arrows along paths.
 * Beyond a path it is less than zero: that is another forest, or none. */
export type Clearance = (p: Point) => number;
export const clearanceAround = (layout: Layout, map: MapInfo, letter: Point): Clearance => {
  const around = map.clearings.map((c) => layout.at(c.id));
  // Those of the Marsh have no signs.
  const signs = map.bends ? [] : (map.closed ?? []).map((path) => pathSpot(map, layout, path));
  // The bridge leads over forests (Law 25.6.2).
  const ways = waysOf(map)
    .filter((ends) => !ends.includes('bridge'))
    .map(([a, b]) => [layout.at(a), layout.at(b)] as const);
  const rivers = riverBorders(map).map(([a, b]) => [layout.at(a), layout.at(b)] as const);
  return ({ x, y }) => {
    const p = { x: letter.x + x, y: letter.y + y };
    return Math.min(
      ...around.map((c) => Math.min(distanceToShield(p, c), distanceToClearing(p, c))),
      ...signs.map((sign) => Math.hypot(p.x - sign.x, p.y - sign.y) - SIGN),
      ...ways.map(([a, b]) => {
        const distance = distanceToLine(p, a, b);
        return (areApart(letter, p, a, b) ? -distance : distance) - SHAFT;
      }),
      ...rivers.map(([a, b]) => distanceToLine(p, a, b) * (areApart(letter, p, a, b) ? -1 : 1)),
    );
  };
};
/** Where a river alone parts two forests, as on the Winter map. A lake's shore is no straight line. */
const riverBorders = (map: MapInfo): MapInfo['paths'] => {
  if (map.coast) return [];
  const ways = new Set(waysOf(map).flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]));
  return map.forests.flatMap(({ id }) => {
    const outline = forestOutline(map, id);
    return outline
      .map((a, i): [string, string] => [a, outline[(i + 1) % outline.length] as string])
      .filter(([a, b]) => !ways.has(`${a}-${b}`));
  });
};
/** Whether the line between two points crosses the one between two others. */
const areApart = (p: Point, q: Point, a: Point, b: Point): boolean => {
  const side = (from: Point, to: Point, x: Point) =>
    (to.x - from.x) * (x.y - from.y) - (to.y - from.y) * (x.x - from.x) > 0;
  return side(a, b, p) !== side(a, b, q) && side(p, q, a) !== side(p, q, b);
};
/** Half of an arrow's shaft, with its edge. */
const SHAFT = 12;
/** A corner under something does no harm. */
const CLEAR = TOKEN / 2 - 8;
/** For where the rows would lie under a clearing, a shield or an arrow. */
const SHIFTS = [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40, 4, -4, 12, -12, 20, -20];

/** They lie below each other, or beside each other in a low forest, and in two columns from the third on. */
export function forestTokenSpots(groups: { count: number }[], clearance?: Clearance): Point[] {
  const { length } = groups;
  const hasNumbers = groups.some((g) => g.count > 1);
  const inColumns = (columns: number, side = 0): Point[] => {
    const rows = Math.ceil(length / columns);
    // Room for a number at the right.
    const left = columns > 1 ? 18 : hasNumbers ? 8 : 0;
    const isAlone = (i: number) => columns > 1 && i === length - 1 && length % columns === 1;
    return Array.from({ length }, (_, i) => ({
      x: ((i % columns) + (isAlone(i) ? side : 0) - (columns - 1) / 2) * (TOKEN + TOKEN_COUNT) - left,
      y: (Math.floor(i / columns) - (rows - 1) / 2) * (TOKEN + 2),
    }));
  };
  if (!clearance) return inColumns(length < 3 ? 1 : 2);
  // One that is alone in its row can lie at either side.
  const shapes = length < 3 ? [] : [inColumns(2), inColumns(2, 1), inColumns(2, 0.5)];
  const inRow = (apart: number) => groups.map((_, i) => ({ x: (i - (length - 1) / 2) * apart, y: 0 }));
  // Where nothing else fits, they overlap.
  const rows = hasNumbers ? [] : [TOKEN + 2, TOKEN - 8, TOKEN - 16].map(inRow);
  const ways = [...shapes, inColumns(1), ...(length > 1 ? rows : [])].flatMap((way) =>
    SHIFTS.flatMap((dx) => SHIFTS.map((dy) => way.map(({ x, y }) => ({ x: x + dx, y: y + dy })))),
  );
  const roomAt = ({ x, y }: Point, i: number) =>
    Math.min(clearance({ x, y }), (groups[i]?.count ?? 1) > 1 ? clearance({ x: x + TOKEN_COUNT, y }) : CLEAR);
  const room = (way: Point[]) => Math.min(CLEAR, ...way.map(roomAt));
  let best = { way: ways[0] ?? [], room: Number.NEGATIVE_INFINITY };
  // Few forests are so narrow that all of them have to be tried.
  for (const way of ways) {
    if (best.room >= CLEAR) break;
    const found = room(way);
    if (found > best.room) best = { way, room: found };
  }
  return best.way;
}

/** The radius of a forest's letter beside its tokens. */
export const LETTER = 11;
/** At a corner of the first token, or of another where something covers that or it would cover a token itself. */
export function forestLetterSpot(tokens: Point[], clearance: Clearance): Point | undefined {
  const corners = [-1, 1].flatMap((y) => [-1, 1, 0].map((x) => ({ x: (x * TOKEN) / 2, y: (y * TOKEN) / 2 })));
  const spots = tokens.flatMap((token) =>
    corners.map((corner) => {
      const spot = { x: token.x + corner.x, y: token.y + corner.y };
      const others = tokens.filter((t) => t !== token);
      const toOthers = Math.min(...others.map((t) => Math.hypot(t.x - spot.x, t.y - spot.y) - TOKEN / 2 + 8));
      return { spot, room: Math.min(LETTER, clearance(spot), toOthers) };
    }),
  );
  return spots.reduce<(typeof spots)[number] | undefined>(
    (best, x) => (!best || x.room > best.room ? x : best),
    undefined,
  )?.spot;
}

/** Whoever camps in a forest: each player's warriors, those with names of their own apart from the others. */
export interface Camp {
  seat: Seat;
  champions: string[];
  /** The others. */
  rest: number;
}
export const campsIn = (view: PlayerView, forest: string): Camp[] =>
  seatsOf(view).flatMap((seat) => {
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
  winter: { wide: { x: 800, y: 717 }, narrow: { x: 318, y: 38 } },
  lake: { wide: { x: 798, y: 758 }, narrow: { x: 102, y: 38 } },
  mountain: { wide: { x: 330, y: 740 }, narrow: { x: 306, y: 38 } },
  marsh: { wide: { x: 768, y: 818 }, narrow: { x: 834, y: 38 } },
  gorge: { wide: { x: 1008, y: 668 }, narrow: { x: 750, y: 38 } },
};

export interface Layout {
  /** Of the items left to craft. */
  supply: Point;
  width: number;
  height: number;
  /** From the coordinates of the map to those of the board. */
  place: (p: Point) => Point;
  /** The letter of a forest, or the pawn in it. */
  forest: (f: MapInfo['forests'][number]) => Point;
  /** Also of the `bends` of a map. */
  at: (id: ClearingId) => Point;
  /** Whether it is on the map, or only drawn beside its clearings. */
  isOnMap: (id: ClearingId) => boolean;
}

/** Of a map whose clearings are never as close to each other as they can be on the others. */
const NARROW: Record<string, Point> = { autumn: { x: 0.65, y: 1.7 } };

/**
 * Map data is drawn for a landscape board. On a narrow screen the same board is stretched into a portrait one, which
 * keeps every path and forest as it is while leaving text large enough to read.
 */
export function layoutFor(map: MapInfo, narrow: boolean): Layout {
  const stretch = narrow ? (NARROW[map.id] ?? { x: 0.74, y: 2 }) : { x: 1, y: 1 };
  const side = CLEARING.width / 2 + (narrow ? 6 : 16);
  const top = (CLEARING.height + LABEL_HEIGHT) / 2 + 8;
  const bottom = CLEARING.height / 2 + 10;
  const xs = map.clearings.map((c) => c.x);
  const ys = map.clearings.map((c) => c.y);
  const [left, up] = [Math.min(...xs), Math.min(...ys)];
  const place = (p: Point) => ({ x: (p.x - left) * stretch.x + side, y: (p.y - up) * stretch.y + top });
  const end = place({ x: Math.max(...xs), y: Math.max(...ys) });
  const spots = new Map(map.forests.map((f) => [f.id, narrow ? roomiest(map, f.id, place) : place(f)]));
  return {
    supply: SUPPLY_SPOTS[map.id] ?? { x: 222, y: 7 },
    width: end.x + side,
    height: end.y + bottom,
    place,
    forest: (f) => spots.get(f.id) as Point,
    at(id) {
      const c = map.clearings.find((x) => x.id === id) ?? map.bends?.[id];
      if (c) return place(c);
      const spot = OFF_MAP_SPOTS[map.id]?.[narrow ? 'narrow' : 'wide'];
      if (!spot) throw new Error(`no room for ${id} on this map`);
      return spot;
    },
    isOnMap: (id) => map.clearings.some((c) => c.id === id),
  };
}

/** Where a forest has the most room for its letter, on a board whose shape isn't that of the map data. */
function roomiest(map: MapInfo, id: string, place: Layout['place']): Point {
  const at = (x: string) => place((map.clearings.find((c) => c.id === x) ?? map.bends?.[x]) as Point);
  const outline = forestOutline(map, id).map(at);
  const clearings = map.clearings.map((c) => place(c));
  const [xs, ys] = [outline.map((p) => p.x), outline.map((p) => p.y)];
  let best = { x: 0, y: 0, room: Number.NEGATIVE_INFINITY };
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 8)
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 8) {
      if (!isInside({ x, y }, outline)) continue;
      const room = Math.min(
        ...clearings.map((c) => distanceToClearing({ x, y }, c)),
        ...outline.map(
          (p, i) => distanceToLine({ x, y }, p, outline[(i + 1) % outline.length] as Point) - PATH_WIDTH / 2,
        ),
      );
      if (room > best.room) best = { x, y, room };
    }
  return best;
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

/** From a point to the shield of a ruler, wherever there may be one. */
export const distanceToShield = (p: Point, c: Point): number =>
  Math.hypot(
    Math.max(0, Math.abs(p.x - c.x - RULER.x) - RULER.width / 2),
    Math.max(0, Math.abs(p.y - c.y - RULER.y) - RULER.height / 2),
  );

/** Of the sign on a closed path. */
export const SIGN = 17;
/** Near the middle of the path, but clear of the clearings and their shields. */
export function signSpot(a: Point, b: Point): Point {
  const spots = [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06, 0.08, -0.08].map((aside) => ({
    x: a.x + (b.x - a.x) * (0.5 + aside),
    y: a.y + (b.y - a.y) * (0.5 + aside),
  }));
  const roomAt = (p: Point) =>
    Math.min(SIGN, ...[a, b].flatMap((c) => [distanceToShield(p, c), distanceToClearing(p, c)]));
  return spots.reduce((best, p) => (roomAt(p) > roomAt(best) ? p : best));
}

/** How far the woodland goes on around the board, for a screen of another shape. */
const OUTSIDE = 720;

/** The items left to craft, between the first two clearings and above the path. A narrow map has no room for them. */
export const SUPPLY = { step: 43, width: 7 * 43, height: 2 * 43, minWidth: 1000 };
/** Or above the third, where that one lies lower. */
const SUPPLY_SPOTS: Record<string, Point> = { lake: { x: 12, y: 7 } };

/** Every path as it is drawn, with those that are closed or flooded: they enclose forests all the same. */
export const waysOf = ({ paths, lines = paths, closed = [] }: MapInfo): MapInfo['paths'] => [
  ...lines,
  ...closed,
];
/** What is drawn for the path between two clearings, which may lead through bends of the map. */
export function wayBetween(
  { paths, lines = paths, bends = {} }: MapInfo,
  from: string,
  to: string,
): MapInfo['paths'] {
  const queue: [string, MapInfo['paths']][] = [[from, []]];
  for (const [at, way] of queue)
    for (const [a, b] of lines) {
      const next = a === at ? b : b === at ? a : undefined;
      if (next === to) return [...way, [a, b]];
      if (next && bends[next] && !way.some((x) => x.includes(next))) queue.push([next, [...way, [a, b]]]);
    }
  return [];
}
/** Of a sign or a bandit on a path. */
export function pathSpot(map: MapInfo, layout: Layout, [from, to]: MapInfo['paths'][number]): Point {
  const way = wayBetween(map, from, to);
  const [a, b] = way[Math.floor(way.length / 2)] ?? [from, to];
  return signSpot(layout.at(a), layout.at(b));
}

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
  const paths = waysOf(map).map(([a, b]) => [layout.at(a), layout.at(b)] as const);
  const rivers = riverCourses(map, layout);
  const lake = lakePoints(map, layout);
  return (p: Point, room: number) =>
    !isInside(p, lake) &&
    lake.every((b, i) => i === 0 || distanceToLine(p, lake[i - 1] as Point, b) > room) &&
    paths.every(([a, b]) => distanceToLine(p, a, b) > PATH_WIDTH / 2 + room) &&
    rivers.every((river) =>
      river.every((b, i) => i === 0 || distanceToLine(p, river[i - 1] as Point, b) > RIVER_WIDTH / 2 + room),
    );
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
