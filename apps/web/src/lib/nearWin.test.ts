import type { PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import type { Names } from './names.ts';
import { nearWin, wayToWin } from './nearWin.ts';

const names = { seat: (n: number) => ['Ann', 'Bob', 'Eve'][n] } as Names;
const points = { type: 'points' };
const fox = { type: 'dominance', card: 'dominance-fox', suit: 'fox' };
const withBob = { type: 'coalition', card: 'dominance-mouse', with: 1 };
const ways = (...args: Parameters<typeof viewOf>) => {
  const view = viewOf(...args);
  return view.seats.map((s) => wayToWin(s, view, names));
};
const near = (...args: Parameters<typeof viewOf>) => {
  const view = viewOf(...args);
  return view.seats.map((s) => nearWin(s, view, names));
};
function viewOf(seats: { score: number; victory: object }[], foxes = 3, winners: number[] = []) {
  return {
    you: 0,
    mapId: 'autumn',
    targetScore: 30,
    winners,
    clearings: Array.from({ length: 4 }, (_, i) => ({ id: `${i}`, suit: 'fox', ruler: i < foxes ? 1 : 0 })),
    seats: seats.map((s, seat) => ({ ...s, seat })),
  } as unknown as PlayerView;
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

test('in a few words, how somebody wins who is near it or no longer scores', () => {
  const seats = [
    { score: 29, victory: points },
    { score: 28, victory: fox },
    { score: 28, victory: withBob },
  ];
  expect(ways(seats)).toEqual([
    { text: '1 point from winning', isNear: true },
    { text: 'Wins next turn unless stopped', isNear: true },
    { text: 'Wins if Bob wins', isNear: true },
  ]);
  expect(ways([{ score: 24, victory: points }, ...seats.slice(1)], 2)).toEqual([
    null,
    { text: 'Has to rule three fox clearings to win', isNear: false },
    { text: 'Wins if Bob wins', isNear: false },
  ]);
  expect(ways(seats, 3, [1])).toEqual([null, null, null]);
});

test('someone with a dominance card who kept their score can win both ways', () => {
  const seats = [
    { score: 9, victory: points },
    { score: 12, victory: { ...fox, keepsScore: true } },
  ];
  expect(near(seats, 2)[1]).toBeNull();
  expect(ways(seats, 2)[1]).toEqual({ text: 'Also wins by ruling three fox clearings', isNear: false });
  expect(ways(seats)[1]).toEqual({ text: 'Wins next turn unless stopped', isNear: true });
  const late = [seats[0], { ...seats[1], score: 28 }] as typeof seats;
  expect(near(late, 2)[1]).toBe('Bob needs only 2 more points to win');
  expect(ways(late, 2)[1]).toEqual({ text: '2 points from winning', isNear: true });
});
