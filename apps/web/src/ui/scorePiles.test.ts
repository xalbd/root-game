import type { PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { markerSpots, pilesOnMap } from './scorePiles.ts';

const board = { width: 1240, height: 860 };
const scored = (...scores: number[]) =>
  ({
    targetScore: 30,
    seats: scores.map((score, seat) => ({ seat, score, victory: { type: 'points' } })),
  }) as unknown as PlayerView;

test('only markers on the same space reach over the map, and more of them higher', () => {
  expect(pilesOnMap(scored(3, 4, 5), board)).toEqual([]);
  const [two] = pilesOnMap(scored(8, 8, 9), board);
  const [three] = pilesOnMap(scored(8, 8, 8), board);
  expect(two?.top).toBeLessThan(board.height);
  expect(three?.top).toBeLessThan(two?.top ?? 0);
  expect(pilesOnMap(scored(8, 8), { width: 700, height: 1200 }), 'no track there').toEqual([]);
});

test('with six players, no marker lies over the figure of another, wherever they are', () => {
  const around = [10, 11, 12, 13];
  const all = around.reduce<number[][]>((some) => some.flatMap((s) => around.map((at) => [...s, at])), [[]]);
  for (const four of all) {
    const spaces = [10, 11, ...four];
    const spots = markerSpots(spaces).map(({ x, up, size }, i) => ({ x: (spaces[i] ?? 0) + x, up, size }));
    for (const [i, a] of spots.entries())
      for (const b of spots.slice(i + 1)) {
        const across = (a.size + b.size) / 2 - Math.abs(a.x - b.x);
        const above = Math.min(a.up + a.size, b.up + b.size) - Math.max(a.up, b.up);
        // Only the edge of the next one in the same pile.
        expect(Math.min(across, above), String(spaces)).toBeLessThan(0.21);
        if (spaces[i] !== spaces[spots.indexOf(b)]) expect(Math.min(across, above)).toBeLessThan(0.001);
      }
  }
});
