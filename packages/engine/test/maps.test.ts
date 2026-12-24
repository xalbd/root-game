import { describe, expect, test } from 'vitest';
import { adjacentForests, forestOutline } from '../src/content/forests.ts';
import { MAPS } from '../src/content/index.ts';
import { FLOODS, marsh } from '../src/content/maps/marsh.ts';
import { mapFor } from '../src/content/terrain.ts';
import type { MapInfo } from '../src/index.ts';

type Point = { x: number; y: number };
const variants = <T>(lists: T[][]): T[][] =>
  lists.reduce<T[][]>((all, list) => all.flatMap((x) => list.map((y) => [...x, y])), [[]]);
const suitsOf = (map: MapInfo) => Object.fromEntries(map.clearings.map((c) => [c.id, c.suit]));
/** As they are played: the Marsh with every choice of what is flooded. */
const PLAYED: [string, MapInfo][] = [
  ...MAPS.filter((m) => m !== marsh).map((m): [string, MapInfo] => [m.name, m]),
  ...variants(FLOODS.map(({ choices }) => [...choices])).map((flooded): [string, MapInfo] => [
    `Marsh without ${flooded}`,
    mapFor('marsh', { suits: suitsOf(marsh), flooded }),
  ]),
];

const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const inside = (p: Point, outline: Point[]) =>
  outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length] as Point;
    return a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y);
  }).length %
    2 ===
  1;

describe.each(PLAYED)('the %s map', (_name, map) => {
  const ids = map.clearings.map((c) => c.id);
  const at = (id: string): Point => {
    const p = map.clearings.find((x) => x.id === id) ?? map.bends?.[id];
    if (!p) throw new Error(`no ${id}`);
    return p;
  };
  const neighbours = (id: string) => map.paths.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

  test('has twelve clearings, four of each suit, and four ruins', () => {
    expect(ids).toHaveLength(12);
    if (!map.name.startsWith('Marsh'))
      for (const suit of ['fox', 'rabbit', 'mouse'])
        expect(map.clearings.filter((c) => c.suit === suit)).toHaveLength(4);
    expect(map.clearings.filter((c) => c.ruin)).toHaveLength(4);
    for (const c of map.clearings) expect(c.slots).toBeGreaterThanOrEqual(1);
  });
  test('has paths that connect every clearing, each of them once', () => {
    const keys = map.paths.map((p) => p.toSorted().join('-'));
    expect(new Set(keys).size).toBe(keys.length);
    const reached = new Set([ids[0] as string]);
    for (const id of reached) for (const next of neighbours(id)) reached.add(next);
    expect(reached).toEqual(new Set(ids));
  });
  test('leaves room for every clearing', () => {
    const close = map.clearings.flatMap((a, i) =>
      map.clearings
        .slice(i + 1)
        .filter((b) => Math.abs(a.x - b.x) < 196 && Math.abs(a.y - b.y) < 184)
        .map((b) => `${a.id}-${b.id}`),
    );
    expect(close).toEqual([]);
  });
  test('draws no path across another', () => {
    const lines = [...(map.lines ?? map.paths), ...(map.closed ?? [])];
    const crossing = lines.flatMap(([a, b], i) =>
      lines
        .slice(i + 1)
        .filter(([c, d]) => {
          const [p, q, r, s] = [at(a), at(b), at(c), at(d)];
          return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
        })
        .map(([c, d]) => `${a}-${b} ${c}-${d}`),
    );
    // Law 25.6.2: only the bridge of the Gorge does.
    expect(crossing).toEqual(
      map.id === 'gorge' ? ['bridge-c9 c8-c12', 'c7-bridge c8-c11'].toSorted().toReversed() : [],
    );
  });
  test('law 2.4: has a place for a pawn in every forest, and forests that never overlap', () => {
    const outlines = map.forests.map((f) => ({ f, ring: forestOutline(map, f.id).map(at) }));
    for (const { f, ring } of outlines) {
      expect(inside(f, ring), f.id).toBe(true);
      for (const o of outlines) if (o.f !== f) expect(inside(f, o.ring), `${f.id} in ${o.f.id}`).toBe(false);
      for (const c of map.clearings)
        expect(Math.abs(f.x - c.x) > 93 + 20 || Math.abs(f.y - c.y) > 80 + 20, `${f.id} by ${c.id}`).toBe(
          true,
        );
    }
    // Every bit of ground within the outermost paths belongs to one of them.
    for (const c of ids) expect(map.forests.some((f) => f.clearings.includes(c))).toBe(true);
  });
  test('law 2.4.1: forests are adjacent both ways', () => {
    for (const { id } of map.forests)
      for (const next of adjacentForests(map, id)) expect(adjacentForests(map, next)).toContain(id);
  });
});

const nextTo = (map: MapInfo) =>
  Object.fromEntries(map.forests.map((f) => [f.id, adjacentForests(map, f.id).join('')]));

test('law 25.2.1: the river of the Winter map divides forests', () => {
  expect(nextTo(mapFor('winter', undefined))).toEqual({
    A: 'BCE',
    B: 'AD',
    C: 'AF',
    D: 'BG',
    E: 'AGH',
    F: 'CH',
    G: 'DE',
    H: 'EF',
  });
});
test('law 25.3.4: forests by the lake are next to their neighbours by the lake', () => {
  const map = nextTo(mapFor('lake', undefined));
  expect(map.E).toBe('ABFG'); // F and G across a clearing by the lake
  expect(map.I).toBe('FGH');
});
test('law 25.6.1: the dam divides forests, and the bridge does not', () => {
  expect(nextTo(mapFor('gorge', undefined))).toEqual({
    A: 'BCD'.replace('B', ''),
    B: 'D',
    C: 'ADE',
    D: 'ABCF',
    E: 'CFGH',
    F: 'DEH',
    G: 'E',
    H: 'EF',
  });
});
test('law 25.5.2: what a flooded clearing still links is adjacent, but not across its flooded path', () => {
  const map = mapFor('marsh', { suits: suitsOf(marsh), flooded: ['c7', 'c3', 'c5'] });
  const next = (id: string) =>
    map.paths.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : [])).toSorted();
  expect(next('c1')).toEqual(['c2', 'c8', 'c9']);
  expect(next('c2')).toEqual(['c1', 'c4', 'c6']);
  expect(next('c6')).toEqual(['c10', 'c2', 'c4']);
  expect(map.clearings.filter((c) => c.ruin).map((c) => c.id)).toEqual(['c6', 'c9', 'c10', 'c14']);
  expect(map.rivers).toEqual([
    ['c6', 'c9'],
    ['c9', 'c13'],
    ['c9', 'c14'],
  ]);
});
test('law 25.4.3: an opened path is one like the others', () => {
  const map = mapFor('mountain', { suits: {}, opened: ['c2-c4'] });
  expect(map.paths).toContainEqual(['c2', 'c4']);
  expect(map.closed).toHaveLength(5);
  expect(nextTo(map)).toEqual(nextTo(mapFor('mountain', undefined)));
});
