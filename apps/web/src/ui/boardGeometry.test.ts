import {
  type ClearingView,
  forestOutline,
  getMap,
  MAPS,
  type MapInfo,
  mapFor,
  type PlayerView,
} from '@root/engine';
import { describe, expect, test } from 'vitest';
import {
  besideFirst,
  besideForest,
  between,
  CLEARING,
  clearanceAround,
  cliffs,
  distanceToClearing,
  distanceToLine,
  distanceToShield,
  FOREST_SPOT,
  forestGround,
  forestLetterSpot,
  forestTokenSpots,
  isInside,
  isOnCliff,
  LABEL_HEIGHT,
  LETTER,
  layoutFor,
  lineUp,
  PATH_WIDTH,
  type Point,
  pines,
  RIVER_WIDTH,
  ranksOf,
  rimTrees,
  rocks,
  SIGN,
  signSpot,
  spotFor,
  standOf,
  TOKEN,
  tokenSpots,
  waysOf,
} from './boardGeometry.ts';
import { lakePoints, riverCourses } from './boardWater.ts';

/** The others aren't fitted to a phone yet. There some of their clearings touch. */
const isTuned = (map: MapInfo, narrow: boolean) => !narrow || map.id === 'autumn';
/** The Marsh with every clearing under water that can be, one way and the other. */
const flooded = (...ids: string[]) => mapFor('marsh', { suits: {}, flooded: ids });
const BOARDS: [string, MapInfo, boolean][] = [
  ...MAPS.filter((m) => m.id !== 'marsh').flatMap((m): [string, MapInfo, boolean][] => [
    [`wide ${m.name}`, m, false],
    [`narrow ${m.name}`, m, true],
  ]),
  ['wide Marsh', flooded('c7', 'c3', 'c5'), false],
  ['other wide Marsh', flooded('c10', 'c14', 'c8'), false],
  ['narrow Marsh', flooded('c7', 'c3', 'c5'), true],
];
const along = (a: Point, b: Point): Point[] =>
  Array.from({ length: 101 }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / 100,
    y: a.y + ((b.y - a.y) * i) / 100,
  }));

describe.each(BOARDS)('the %s board', (_, map, narrow) => {
  const layout = layoutFor(map, narrow);
  const clearings = map.clearings.map((c) => ({ id: c.id, ...layout.at(c.id) }));
  const paths = waysOf(map).map(([a, b]) => ({ a, b, points: along(layout.at(a), layout.at(b)) }));

  test('has the shape of its screen', () => {
    const shape = layout.width / layout.height;
    const [least, most] = narrow ? [0.6, 0.72] : [map.id === 'autumn' ? 1.44 : 1.37, 1.52];
    expect(shape).toBeGreaterThan(least);
    expect(shape).toBeLessThan(most);
  });
  test('keeps every clearing on the board and apart from the others', () => {
    for (const c of clearings) {
      expect(c.x - CLEARING.width / 2).toBeGreaterThan(0);
      expect(c.x + CLEARING.width / 2).toBeLessThan(layout.width);
      expect(c.y - (CLEARING.height + LABEL_HEIGHT) / 2).toBeGreaterThan(0);
      expect(c.y + CLEARING.height / 2).toBeLessThan(layout.height);
      for (const other of clearings) {
        if (other === c) continue;
        const gapX = Math.abs(c.x - other.x) - CLEARING.width;
        const gapY = Math.abs(c.y - other.y) - CLEARING.height - LABEL_HEIGHT / 2;
        expect(Math.max(gapX, gapY), `${c.id} and ${other.id}`).toBeGreaterThan(
          isTuned(map, narrow) ? 5 : -25,
        );
      }
    }
  });
  test('leads no path or river past the corner of another clearing', () => {
    for (const { a, b, points } of paths) {
      for (const c of clearings) {
        if (c.id === a || c.id === b) continue;
        const gap = Math.min(...points.map((p) => distanceToClearing(p, c)));
        expect(gap, `${a}-${b} past ${c.id}`).toBeGreaterThan(PATH_WIDTH / 2 + 2);
      }
    }
    const onRiver = new Set(getMap(map.id).rivers.flat());
    for (const river of riverCourses(map, layout))
      for (const c of clearings.filter((x) => !onRiver.has(x.id))) {
        river.slice(1).forEach((p, i) => {
          const gap = Math.min(...along(river[i] as Point, p).map((x) => distanceToClearing(x, c)));
          expect(gap, `river past ${c.id}`).toBeGreaterThan(isTuned(map, narrow) ? 15 : 0);
        });
      }
  });
  test('has its lake beside the paths, and only behind the clearing at the mouth of the river', () => {
    const lake = lakePoints(map, layout);
    const gapTo = (points: (p: Point) => number) => Math.min(...lake.map(points));
    for (const [a, b] of waysOf(map))
      expect(
        gapTo((p) => distanceToLine(p, layout.at(a), layout.at(b))),
        `${a}-${b}`,
      ).toBeGreaterThan(PATH_WIDTH / 2 + 2);
    // A phone is too narrow for that: there it reaches a little way behind the next one.
    for (const c of clearings.filter((x) => !narrow && !(map.coast ?? ['c9']).includes(x.id)))
      expect(
        gapTo((p) => distanceToClearing(p, c)),
        c.id,
      ).toBeGreaterThan(8);
  });
  test('has room for an arrow along every path, pointing the right way', () => {
    for (const [from, to] of waysOf(map)) {
      const [p, q] = [layout.at(from), layout.at(to)];
      const [a, b] = between(p, q);
      const along =
        ((b.x - a.x) * (q.x - p.x) + (b.y - a.y) * (q.y - p.y)) / Math.hypot(q.x - p.x, q.y - p.y);
      expect(along, `${from}-${to}`).toBeGreaterThan(30);
    }
  });
  test('leaves room for a pawn in every forest', () => {
    for (const f of map.forests) {
      const p = layout.forest(f);
      const gaps = [
        ...clearings.map((c) => distanceToClearing(p, c)),
        ...waysOf(map).map(([a, b]) => distanceToLine(p, layout.at(a), layout.at(b)) - PATH_WIDTH / 2),
        // A phone is too narrow for that.
        ...(narrow ? [] : riverCourses(map, layout).flat()).map(
          (q) => Math.hypot(p.x - q.x, p.y - q.y) - RIVER_WIDTH / 2,
        ),
      ];
      expect(Math.min(...gaps), f.id).toBeGreaterThan(FOREST_SPOT - 4);
    }
  });
  test.skipIf(narrow)(
    'leaves two relics in every forest clear of clearings and of the shields of rulers',
    () => {
      for (const f of map.forests)
        for (const spot of forestTokenSpots([{ count: 1 }, { count: 1 }])) {
          const at = layout.forest(f);
          const p = { x: at.x + spot.x, y: at.y + spot.y };
          for (const c of clearings) {
            const room = Math.min(distanceToShield(p, c), distanceToClearing(p, c));
            // A little of the rim or of the edge of a relic may be hidden.
            expect(room, `${f.id} beside ${c.id}`).toBeGreaterThan(TOKEN / 2 - 13);
          }
        }
    },
  );
  test.skipIf(narrow)('keeps three kinds of relics in a forest in sight', () => {
    for (const f of map.forests) {
      const clearance = clearanceAround(layout, map, layout.forest(f));
      // Half a unit less than above, since this counts arrows as well.
      for (const spot of forestTokenSpots([{ count: 1 }, { count: 1 }, { count: 1 }], clearance))
        expect(clearance(spot), f.id).toBeGreaterThan(TOKEN / 2 - 13.5);
    }
  });
  test.skipIf(narrow)('keeps two relics in a forest clear of the arrows around it', () => {
    for (const f of map.forests) {
      const at = layout.forest(f);
      for (const spot of forestTokenSpots([{ count: 1 }, { count: 1 }], clearanceAround(layout, map, at))) {
        const p = { x: at.x + spot.x, y: at.y + spot.y };
        const gaps = waysOf(map)
          .filter((ends) => !ends.includes('bridge'))
          .map(([a, b]) => distanceToLine(p, layout.at(a), layout.at(b)));
        // An arrow is 24 wide with its edge, so most of a relic stays in sight.
        expect(Math.min(...gaps), f.id).toBeGreaterThan(TOKEN / 2 + 2);
      }
    }
  });
  test.skipIf(narrow)('keeps the number of two alike relics in a forest in sight', () => {
    for (const f of map.forests) {
      const clearance = clearanceAround(layout, map, layout.forest(f));
      for (const spot of forestTokenSpots([{ count: 2 }], clearance))
        expect.soft(clearance({ x: spot.x + TOKEN / 2 + 4, y: spot.y }), f.id).toBeGreaterThan(5);
    }
  });
  test.skipIf(narrow)('shows the letter of a forest with relics', () => {
    for (const f of map.forests) {
      const clearance = clearanceAround(layout, map, layout.forest(f));
      for (const kinds of [1, 2, 3]) {
        const tokens = forestTokenSpots(Array(kinds).fill({ count: 1 }), clearance);
        const letter = forestLetterSpot(tokens, clearance);
        expect(letter && clearance(letter), `${f.id} with ${kinds}`).toBeGreaterThan(LETTER - 5);
      }
    }
  });
  test.skipIf(narrow)('keeps relics and the letter in their own forest, and out of the lake', () => {
    for (const f of map.forests) {
      const at = layout.forest(f);
      const clearance = clearanceAround(layout, map, at);
      const outline = forestOutline(map, f.id).map(layout.at);
      // Only paths and the shore are the edge of a forest by the lake, not the line between its clearings there.
      const lake = lakePoints(map, layout);
      const isHome = (p: Point) => (lake.length ? !isInside(p, lake) : isInside(p, outline));
      for (const kinds of [1, 2, 3]) {
        const tokens = forestTokenSpots(Array(kinds).fill({ count: 1 }), clearance);
        const letter = forestLetterSpot(tokens, clearance);
        for (const p of letter ? [...tokens, letter] : tokens)
          expect.soft(isHome({ x: at.x + p.x, y: at.y + p.y }), `${f.id} with ${kinds}`).toBe(true);
      }
    }
  });
  test.skipIf(narrow || map.bends)('shows the sign on every closed path', () => {
    for (const [a, b] of map.closed ?? []) {
      const sign = signSpot(layout.at(a), layout.at(b));
      for (const c of clearings)
        expect(
          Math.min(distanceToShield(sign, c), distanceToClearing(sign, c)),
          `${a}-${b} beside ${c.id}`,
        ).toBeGreaterThan(SIGN - 7);
    }
  });
  test('marks each forest between its paths', () => {
    // Law 25.6.2: the bridge leads over forests and doesn't divide them.
    const ways = waysOf(map).filter((ends) => !ends.includes('bridge'));
    for (const { id } of map.forests) {
      const ground = forestGround(map, layout, id);
      const gaps = ground.flatMap((p) =>
        ways.map(([a, b]) => distanceToLine(p, layout.at(a), layout.at(b)) - PATH_WIDTH / 2),
      );
      expect(Math.min(...gaps), id).toBeGreaterThan(0);
    }
  });
  test('grows trees, and the same ones every time', () => {
    expect(pines(map, layout).flat().length).toBeGreaterThan(300);
    expect(pines(map, layout)).toEqual(pines(map, layoutFor(map, narrow)));
    expect(rocks(map, layout).length).toBeGreaterThan(2);
    const steep = cliffs(map, layout);
    expect(steep).toHaveLength(map.id === 'autumn' ? 2 : 0);
    expect(rocks(map, layout).some((r) => steep.some((c) => isOnCliff(r, c)))).toBe(false);
    const around = Map.groupBy(rimTrees(map, layout), (t) => t.suit);
    expect([...around.keys()].sort()).toEqual(['fox', 'mouse', 'rabbit']);
  });
});

test('an arrow from a forest starts at the pawn and stops at the rim', () => {
  const [from, to] = besideForest({ x: 0, y: 0 }, { x: 300, y: 0 });
  expect(from).toEqual({ x: 0, y: 0 });
  expect(to.x).toBeCloseTo(300 - CLEARING.width / 2 - 10);
  // In a clearing that nearly touches it, there is no room for one.
  expect(besideForest({ x: 0, y: 0 }, { x: 40, y: 0 })[1]).toEqual({ x: 0, y: 0 });
});

describe('where warriors stand', () => {
  const three = [0, 1, 2];
  test('up to three of one army stand side by side', () => {
    expect(besideFirst({ 2: 3 }, three)).toEqual(new Map([[2, [-39, -78]]]));
    expect(besideFirst({ 1: 3 }, three)).toEqual(new Map([[1, [39, -39]]]));
    expect(besideFirst({ 0: 1 }, three)).toEqual(new Map([[0, []]]));
  });
  test('more, or those without room beside another army, are a crowd with a number', () => {
    expect(besideFirst({ 0: 4 }, three).has(0)).toBe(false);
    const full = besideFirst({ 0: 2, 1: 1, 2: 2 }, three);
    expect([full.has(0), full.has(1), full.has(2)]).toEqual([false, true, false]);
  });
  test('an army is never split by another', () => {
    const four = [0, 1, 2, 3];
    expect(besideFirst({ 0: 2, 1: 5 }, four).has(0)).toBe(false);
    expect(besideFirst({ 0: 2, 1: 1 }, three).has(0)).toBe(false);
    expect(besideFirst({ 1: 1, 2: 3 }, four).has(2)).toBe(false);
    expect(besideFirst({ 1: 1, 2: 2 }, four).get(2)).toEqual([39]);
  });
  test('a large army fills the free spots beside it, and those behind look between the figures in front', () => {
    const rows = (n: number) =>
      ranksOf({ 0: n }, three)
        .get(0)
        ?.map((p) => p.row);
    expect(rows(4)).toEqual([0, 0, 1]);
    expect(rows(5)).toEqual([0, 0, 1, 1]);
    expect(rows(20)).toEqual([0, 0, 1, 1, 2, 2, 2]);
    expect(rows(3)).toBeUndefined();
    expect(standOf([], 1, undefined, ranksOf({ 0: 5 }, three).get(0)).number).toBe(39);
  });
  test('a large army leaves the spots of others alone', () => {
    for (const others of [{ 1: 1 }, { 1: 5 }, { 2: 1 }, { 1: 2, 2: 6 }]) {
      for (const [seat, ranks] of ranksOf({ 0: 5, ...others }, three)) {
        const own = ranks.map((p) => p.x + spotFor(seat, three).x);
        for (const s of Object.keys(others).map(Number).concat(0))
          if (s !== seat) for (const p of own) expect(Math.abs(p - spotFor(s, three).x)).toBeGreaterThan(17);
      }
    }
    expect(ranksOf({ 0: 5, 1: 1 }, three).has(0)).toBe(false);
  });
  test('those with names of their own take the first places of their army', () => {
    const stand = (count: number, names: string[]) =>
      standOf(names, 1, besideFirst({ 0: count }, three).get(0), ranksOf({ 0: count }, three).get(0));
    expect(stand(3, ['thief'])).toMatchObject({
      champions: [{ name: 'thief', x: 0 }],
      places: [{ x: 39 }, { x: 78 }],
      number: null,
    });
    expect(stand(7, ['thief', 'cheat'])).toMatchObject({ champions: [{ x: 0 }, { x: 39 }], number: 78 });
    // Without room for them, they stand close together, and the others behind them.
    expect(standOf(['thief', 'cheat'], -1, undefined, undefined)).toEqual({
      champions: [
        { name: 'thief', x: 0 },
        { name: 'cheat', x: -19 },
      ],
      places: null,
      aside: -38,
      number: -38,
    });
  });
  test('nobody stands on anybody else', () => {
    for (const all of [[0, 1], three, [0, 1, 2, 3]])
      for (let n = 0; n < 4 ** all.length; n++) {
        const warriors = Object.fromEntries(all.map((s) => [s, Math.floor(n / 4 ** s) % 4]));
        const beside = besideFirst(warriors, all);
        const spots = all.flatMap((s) =>
          warriors[s] ? [0, ...(beside.get(s) ?? [])].map((x) => x + spotFor(s, all).x) : [],
        );
        const sorted = spots.toSorted((a, b) => a - b);
        for (const [i, x] of sorted.entries()) if (i) expect(x - (sorted[i - 1] ?? 0)).toBeGreaterThan(27);
      }
  });
});

describe('hirelings beside four players', () => {
  const clearingWith = (...seats: number[]) => ({
    id: 'c1',
    warriors: Object.fromEntries(seats.map((seat) => [seat, 1])),
  });
  const view = {
    seats: [0, 1, 2, 3].map((seat) => ({ seat })),
    hirelings: [4, 5, 6].map((seat) => ({ seat })),
    pawns: {},
  } as unknown as PlayerView;
  const line = (...seats: number[]) => lineUp(view, clearingWith(...seats) as unknown as ClearingView);

  test('players keep their own spots, and hirelings take free ones', () => {
    expect(line(0, 2).map((seat) => (seat < 0 ? null : seat))).toEqual([0, null, 2, null]);
    expect(line(0, 2, 5).indexOf(0)).toBe(0);
    expect(line(0, 2, 5).indexOf(2)).toBe(2);
    expect(line(0, 2, 5)).toContain(5);
  });
  test('more than four stand closer together, all inside the clearing', () => {
    const all = line(0, 1, 2, 3, 4, 6);
    expect(all).toEqual([0, 1, 2, 3, 4, 6]);
    const xs = all.map((seat) => spotFor(seat, all).x);
    expect(new Set(xs).size).toBe(6);
    const four = line(0, 1, 2, 3);
    expect(Math.max(...xs)).toBe(Math.max(...four.map((seat) => spotFor(seat, four).x)));
  });
});

describe('several tokens of a kind', () => {
  const [alone] = tokenSpots([{ count: 5 }]);
  test('lie far enough apart to see each when there is room', () => {
    expect(alone?.step).toBeGreaterThan(TOKEN / 2);
  });
  test('lie closer together beside others, without leaving the clearing', () => {
    const spots = tokenSpots([{ count: 1 }, { count: 3 }, { count: 1 }]);
    expect(spots[1]?.step).toBeLessThan(alone?.step ?? 0);
    const last = spots.at(-1);
    expect((last?.x ?? 0) + TOKEN / 2).toBeLessThan(80);
    // The third of the pile stays clear of the next token.
    const end = (spots[1]?.x ?? 0) + 2 * (spots[1]?.step ?? 0) + TOKEN / 2;
    expect(end).toBeLessThanOrEqual((last?.x ?? 0) - TOKEN / 2);
  });
});
