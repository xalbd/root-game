import { getMap } from '@root/engine';
import { describe, expect, test } from 'vitest';
import {
  besideFirst,
  besideForest,
  between,
  CLEARING,
  cliffs,
  distanceToClearing,
  distanceToLine,
  FOREST_SPOT,
  forestGround,
  isOnCliff,
  LABEL_HEIGHT,
  lakePoints,
  layoutFor,
  PATH_WIDTH,
  type Point,
  pines,
  RIVER_WIDTH,
  ranksOf,
  rimTrees,
  riverPoints,
  rocks,
  spotFor,
  standOf,
} from './boardGeometry.ts';

const map = getMap('autumn');
const along = (a: Point, b: Point): Point[] =>
  Array.from({ length: 101 }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / 100,
    y: a.y + ((b.y - a.y) * i) / 100,
  }));

describe.each([
  ['wide', false],
  ['narrow', true],
] as const)('the %s Autumn board', (_, narrow) => {
  const layout = layoutFor(map, narrow);
  const clearings = map.clearings.map((c) => ({ id: c.id, ...layout.at(c.id) }));
  const paths = map.paths.map(([a, b]) => ({ a, b, points: along(layout.at(a), layout.at(b)) }));

  test('has the shape of its screen', () => {
    expect(layout.width / layout.height).toBeCloseTo(narrow ? 0.68 : 1.47, 1);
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
        expect(Math.max(gapX, gapY), `${c.id} and ${other.id}`).toBeGreaterThan(5);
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
    const river = riverPoints(map, layout);
    const onRiver = new Set(map.rivers.flat());
    for (const c of clearings.filter((x) => !onRiver.has(x.id))) {
      river.slice(1).forEach((p, i) => {
        const gap = Math.min(...along(river[i] as Point, p).map((x) => distanceToClearing(x, c)));
        expect(gap, `river past ${c.id}`).toBeGreaterThan(15);
      });
    }
  });
  test('has its lake beside the paths, and only behind the clearing at the mouth of the river', () => {
    const lake = lakePoints(map, layout);
    const gapTo = (points: (p: Point) => number) => Math.min(...lake.map(points));
    for (const [a, b] of map.paths)
      expect(
        gapTo((p) => distanceToLine(p, layout.at(a), layout.at(b))),
        `${a}-${b}`,
      ).toBeGreaterThan(PATH_WIDTH / 2 + 2);
    // A phone is too narrow for that: there it reaches a little way behind the next one.
    for (const c of clearings.filter((x) => !narrow && x.id !== map.rivers.at(-1)?.[1]))
      expect(
        gapTo((p) => distanceToClearing(p, c)),
        c.id,
      ).toBeGreaterThan(8);
  });
  test('has room for an arrow along every path, pointing the right way', () => {
    for (const [from, to] of map.paths) {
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
        ...map.paths.map(([a, b]) => distanceToLine(p, layout.at(a), layout.at(b)) - PATH_WIDTH / 2),
        // A phone is too narrow for that.
        ...(narrow ? [] : riverPoints(map, layout)).map(
          (q) => Math.hypot(p.x - q.x, p.y - q.y) - RIVER_WIDTH / 2,
        ),
      ];
      expect(Math.min(...gaps), f.id).toBeGreaterThan(FOREST_SPOT - 4);
    }
  });
  test('marks each forest between its paths', () => {
    for (const { id } of map.forests) {
      const ground = forestGround(map, layout, id);
      const gaps = ground.flatMap((p) =>
        map.paths.map(([a, b]) => distanceToLine(p, layout.at(a), layout.at(b)) - PATH_WIDTH / 2),
      );
      expect(Math.min(...gaps), id).toBeGreaterThan(0);
    }
  });
  test('grows trees, and the same ones every time', () => {
    expect(pines(map, layout).flat().length).toBeGreaterThan(300);
    expect(pines(map, layout)).toEqual(pines(map, layoutFor(map, narrow)));
    expect(rocks(map, layout).length).toBeGreaterThan(2);
    const steep = cliffs(map, layout);
    expect(steep).toHaveLength(2);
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
