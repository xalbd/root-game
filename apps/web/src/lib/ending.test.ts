import type { PlayerView, Victory } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { expect, test } from 'vitest';
import { pointsBySource, resultOf, wonBy } from './ending.ts';
import type { Names } from './names.ts';

const scored = (version: number, seat: number, points: number, reason: string) =>
  ({
    type: 'choice',
    version,
    events: [{ type: 'scored', seat, points, reason }],
  }) as unknown as PublicLogEntry;

test('adds up points by source, most first, and what cost points last', () => {
  const log = [
    scored(1, 0, 2, 'crafting an item'),
    scored(2, 0, -3, 'turmoil'),
    scored(3, 0, 3, 'roosts'),
    scored(4, 1, 9, 'roosts'),
    scored(5, 0, 4, 'roosts'),
  ];
  expect(pointsBySource(log, 0)).toEqual([
    { source: 'roosts', points: 7 },
    { source: 'crafting an item', points: 2 },
    { source: 'turmoil', points: -3 },
  ]);
  expect(pointsBySource(log, 2)).toEqual([]);
});

const ended = (seats: { score: number; victory: Victory }[], winners: number[]) =>
  ({
    mapId: 'autumn',
    clearings: [],
    winners,
    seats: seats.map((s, seat) => ({ ...s, seat })),
  }) as unknown as PlayerView;

test('says how the game was won', () => {
  const names = {} as Names;
  const points = { type: 'points' } as const;
  expect(
    wonBy(
      ended(
        [
          { score: 12, victory: points },
          { score: 31, victory: points },
        ],
        [1],
      ),
      names,
    ),
  ).toBe('With 31 points');
  const fox = { type: 'dominance', card: 'dominance-fox', suit: 'fox' } as const;
  expect(wonBy(ended([{ score: 11, victory: fox }], [0]), names)).toBe('By dominance (Fox)');
  const allied = { type: 'coalition', card: 'dominance-fox', with: 1 } as const;
  const together = ended(
    [
      { score: 10, victory: allied },
      { score: 30, victory: points },
    ],
    [0, 1],
  );
  expect(wonBy(together, names)).toBe('With 30 points');
});

test('someone who kept their score shows what they won by', () => {
  const names = { seat: () => 'Bob' } as unknown as Names;
  const both = { type: 'dominance', card: 'dominance-fox', suit: 'fox', keepsScore: true } as const;
  const end = (score: number, winners: number[]) => {
    const view = { ...ended([{ score, victory: both }], winners), targetScore: 30 };
    return [resultOf(view.seats[0] as never, view, names), wonBy(view, names)];
  };
  expect(end(31, [0])).toEqual(['31', 'With 31 points']);
  expect(end(12, [0])).toEqual(['0 of 3 fox clearings', 'By dominance (Fox)']);
  expect(end(12, [])[0]).toBe('12');
});

test('someone who played for dominance has no score', () => {
  const names = { seat: () => 'Bob' } as unknown as Names;
  const fox = { type: 'dominance', card: 'dominance-fox', suit: 'fox' } as const;
  const allied = { type: 'coalition', card: 'dominance-fox', with: 1 } as const;
  const seats = [
    { score: 20, victory: fox },
    { score: 30, victory: { type: 'points' } as const },
    { score: 9, victory: allied },
  ];
  const view = ended(seats, [1]);
  expect(view.seats.map((s) => resultOf(s, view, names))).toEqual(['0 of 3 fox clearings', '30', 'With Bob']);
});
