import { getMap } from '@root/engine';
import { expect, test } from 'vitest';
import { layoutFor } from './boardGeometry.ts';
import { arrowEnds, crossesClearing } from './MapArrow.tsx';

const map = getMap('autumn');
const layout = layoutFor(map, false);
const crosses = (from: string, to: string) => {
  const ends = arrowEnds(from, to, map, layout);
  return ends && crossesClearing(ends, [from, to], map, layout);
};

test('no arrow along a path lies on another clearing', () => {
  for (const [a, b] of map.paths)
    expect(crosses(`clearing:${a}`, `clearing:${b}`), `${a} to ${b}`).toBe(false);
});

test('no arrow for what stays where it is', () => {
  expect(arrowEnds('clearing:c1', 'clearing:c1', map, layout)).toBeNull();
});

test('slipping past a clearing would look as if the pawn came from there', () => {
  const past = map.forests.flatMap((f) =>
    f.clearings.filter((c) => crosses(`clearing:${c}`, `forest:${f.id}`)).map((c) => `${c} ${f.id}`),
  );
  expect(past).toEqual(['c6 C', 'c11 G']);
});
