import type { PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { besidePiles, pilesOnMap } from './scorePiles.ts';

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

test('what changed in a clearing moves aside for them, by as little as possible', () => {
  const piles = [{ left: 100, right: 150, top: 800 }];
  expect(besidePiles(piles, 130, 200, 850, 1240)).toBe(150);
  expect(besidePiles(piles, 20, 100, 850, 1240), 'to the left').toBe(0);
  expect(besidePiles(piles, 130, 200, 790, 1240), 'above it').toBe(130);
  expect(besidePiles(piles, 200, 200, 850, 1240), 'beside it').toBe(200);
  expect(besidePiles(piles, 130, 200, 850, 300), 'no room').toBe(130);
});
