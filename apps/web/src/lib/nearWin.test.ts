import type { PlayerView, SeatView } from '@root/engine';
import { expect, test } from 'vitest';
import type { Names } from './names.ts';
import { nearWin } from './nearWin.ts';

const names = { seat: (n: number) => ['Ann', 'Bob', 'Eve'][n] } as Names;
const points = { type: 'points' };
const fox = { type: 'dominance', card: 'dominance-fox', suit: 'fox' };
const withBob = { type: 'coalition', card: 'dominance-mouse', with: 1 };
function near(seats: { score: number; victory: object }[], foxes = 3, winners: number[] = []) {
  const view = {
    you: 0,
    mapId: 'autumn',
    targetScore: 30,
    winners,
    clearings: Array.from({ length: 4 }, (_, i) => ({ id: `${i}`, suit: 'fox', ruler: i < foxes ? 1 : 0 })),
    seats: seats.map((s, seat) => ({ ...s, seat })),
  } as unknown as PlayerView;
  return view.seats.map((s: SeatView) => nearWin(s, view, names));
}

test('says who needs at most five points', () => {
  const seats = [
    { score: 29, victory: points },
    { score: 25, victory: points },
    { score: 24, victory: points },
  ];
  expect(near(seats)).toEqual([
    'You need only 1 more point to win',
    'Bob needs only 5 more points to win',
    null,
  ]);
  expect(near(seats, 3, [0])).toEqual([null, null, null]);
});

test('law 3.3.1: says who wins by dominance if nothing changes, and with whom', () => {
  const seats = [
    { score: 9, victory: points },
    { score: 28, victory: fox },
    { score: 28, victory: withBob },
  ];
  expect(near(seats, 2)).toEqual([null, null, null]);
  expect(near(seats)).toEqual([
    null,
    'Bob wins at the start of their next Birdsong if they still rule three fox clearings, together with Eve',
    null,
  ]);
});
