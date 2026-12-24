import { describe, expect, test } from 'vitest';
import { adjacentForests, forestOutline } from '../src/content/forests.ts';
import { autumn as map } from '../src/content/maps/autumn.ts';

type Point = { x: number; y: number };
const at = (id: string): Point => {
  const c = map.clearings.find((x) => x.id === id);
  if (!c) throw new Error(`no clearing ${id}`);
  return c;
};
const ids = map.clearings.map((c) => c.id);
const key = (pair: string[]) => pair.toSorted().join('-');
const neighbours = (id: string) => map.paths.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

/** Positive when c is to the right of the line from a to b, as seen on the screen. */
const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const cross = ([a, b]: string[], [c, d]: string[]) => {
  const [p, q, r, s] = [a, b, c, d].map((id) => at(id as string)) as [Point, Point, Point, Point];
  return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
};
const inside = (p: Point, outline: Point[]) =>
  outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length] as Point;
    return a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y);
  }).length %
    2 ===
  1;

/** The areas the paths enclose, found from the drawing alone: follow each path and keep turning the same way. */
function enclosedAreas(): string[][] {
  const areas: string[][] = [];
  const walked = new Set<string>();
  for (const [a, b] of map.paths.flatMap(([a, b]) => [[a, b] as const, [b, a] as const])) {
    const area: string[] = [];
    let [from, to]: readonly [string, string] = [a, b];
    while (!walked.has(`${from}>${to}`)) {
      walked.add(`${from}>${to}`);
      area.push(from);
      const angle = (id: string) => Math.atan2(at(id).y - at(to).y, at(id).x - at(to).x);
      const turn = (id: string) => (angle(id) - angle(from) + 4 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
      const next = neighbours(to).toSorted((x, y) => turn(x) - turn(y))[0] as string;
      [from, to] = [to, next];
    }
    const size = area.reduce((sum, id, i) => {
      const [p, q] = [at(id), at(area[(i + 1) % area.length] as string)];
      return sum + p.x * q.y - q.x * p.y;
    }, 0);
    // The one area that turns the other way is everything outside the map.
    if (area.length && size < 0) areas.push(area);
  }
  return areas;
}

describe('the Autumn map', () => {
  test('has 12 clearings, four of each suit', () => {
    expect(ids).toEqual(Array.from({ length: 12 }, (_, i) => `c${i + 1}`));
    for (const suit of ['fox', 'rabbit', 'mouse']) {
      expect(map.clearings.filter((c) => c.suit === suit)).toHaveLength(4);
    }
  });
  test('law 5.1.4: has four ruins, each in a slot of its own clearing', () => {
    const ruins = map.clearings.filter((c) => c.ruin);
    expect(ruins).toHaveLength(4);
    for (const c of ruins) expect(c.slots).toBeGreaterThan(0);
  });
  test('has 22 building slots, one to three in each clearing', () => {
    const slots = map.clearings.map((c) => c.slots);
    expect(slots.reduce((a, b) => a + b)).toBe(22);
    expect([Math.min(...slots), Math.max(...slots)]).toEqual([1, 3]);
  });
  test('has 18 different paths that connect every clearing', () => {
    expect(new Set(map.paths.map(key)).size).toBe(18);
    expect(map.paths).toHaveLength(18);
    for (const [a, b] of map.paths) expect(a).not.toBe(b);
    const reached = new Set(['c1']);
    for (const id of reached) for (const next of neighbours(id)) reached.add(next);
    expect(reached).toEqual(new Set(ids));
  });
  test('draws no path or river across a path', () => {
    const lines = [...map.paths, ...map.rivers];
    const crossing = lines.flatMap((a, i) =>
      lines.slice(i + 1).flatMap((b) => (cross(a, b) ? [[a, b]] : [])),
    );
    expect(crossing).toEqual([]);
  });
  test('has one river that never runs along a path', () => {
    const paths = new Set(map.paths.map(key));
    for (const river of map.rivers) expect(paths).not.toContain(key(river));
    map.rivers.slice(1).forEach(([from], i) => {
      expect(from).toBe(map.rivers[i]?.[1]);
    });
  });
  test('law 3.3.1.2: opposite corners are the outermost clearings', () => {
    const farthest = (score: (p: Point) => number) =>
      map.clearings.reduce((a, b) => (score(b) > score(a) ? b : a)).id;
    const [topLeft, bottomRight] = [farthest((p) => -p.x - p.y), farthest((p) => p.x + p.y)];
    const [topRight, bottomLeft] = [farthest((p) => p.x - p.y), farthest((p) => p.y - p.x)];
    expect(map.opposites.map(key)).toEqual([key([topLeft, bottomRight]), key([topRight, bottomLeft])]);
  });
});

describe('forests', () => {
  test('law 2.4: are exactly the areas that the paths and clearings enclose', () => {
    expect(map.forests.map((f) => key(f.clearings)).toSorted()).toEqual(enclosedAreas().map(key).toSorted());
  });
  test('surround the place where a pawn stands', () => {
    for (const f of map.forests) {
      const outline = forestOutline(map, f.id);
      expect(outline.toSorted()).toEqual(f.clearings.toSorted());
      expect(inside(f, outline.map(at)), f.id).toBe(true);
      const others = map.forests.filter((x) => x.id !== f.id);
      for (const o of others)
        expect(inside(f, forestOutline(map, o.id).map(at)), `${f.id} in ${o.id}`).toBe(false);
    }
  });
  test('law 2.4.1: are adjacent across exactly one path, both ways', () => {
    const adjacent = Object.fromEntries(map.forests.map((f) => [f.id, adjacentForests(map, f.id).join('')]));
    expect(adjacent).toEqual({ A: 'BC', B: 'ACD', C: 'ABEF', D: 'BG', E: 'CFG', F: 'CE', G: 'DE' });
    for (const [a, others] of Object.entries(adjacent)) {
      for (const b of others) expect(adjacent[b]).toContain(a);
    }
  });
});
