import type { PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { pilesOnMap } from './scorePiles.ts';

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
