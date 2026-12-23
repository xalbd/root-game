import { getMap, type PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { alliesOf, goalOf } from './goal.ts';
import type { Names } from './names.ts';

const names = { seat: (n: number) => ['Ann', 'Bob', 'Eve'][n] } as Names;
const view = {
  mapId: 'autumn',
  clearings: ['fox', 'fox', 'mouse'].map((suit, i) => ({ id: `${i}`, suit, ruler: i === 1 ? 1 : 0 })),
  seats: [
    { seat: 0, victory: { type: 'dominance', card: 'dominance-fox', suit: 'fox' } },
    { seat: 1, victory: { type: 'points' } },
    { seat: 2, victory: { type: 'coalition', card: 'dominance-mouse', with: 1 } },
  ],
} as unknown as PlayerView;
const [ann, bob, eve] = view.seats as [
  PlayerView['seats'][0],
  PlayerView['seats'][0],
  PlayerView['seats'][0],
];

test('dominance counts the clearings of its suit', () => {
  expect(goalOf(ann, view, names)).toMatchObject({ short: 'Fox', progress: '1 of 3', ruled: ['0'] });
  expect(goalOf(bob, view, names)).toBeNull();
});

test('law 3.3.1: opposite corners, only the pair that is nearest to done', () => {
  const corners = (ruled: string[]) => {
    const clearings = ['c1', 'c2', 'c3', 'c12', 'c9'].map((id) => ({
      id,
      suit: 'fox',
      ruler: ruled.includes(id) ? 0 : null,
    }));
    const birds = { ...ann, victory: { type: 'dominance', card: 'dominance-bird', suit: 'bird' } };
    return goalOf(birds as typeof ann, { ...view, clearings } as PlayerView, names);
  };
  const [pair, other] = getMap('autumn').opposites as [[string, string], [string, string]];
  expect(corners([...pair, other[0]])).toMatchObject({ progress: '2 of 2', isMet: true, ruled: [...pair] });
  expect(corners([pair[0], other[1]])?.ruled.toSorted()).toEqual([pair[0], other[1]].toSorted());
});

test('law 9.2.8: both sides of a coalition say with whom', () => {
  expect(goalOf(eve, view, names)?.short).toBe('With Bob');
  expect(alliesOf(bob, view)).toEqual([eve]);
  expect(alliesOf(ann, view)).toEqual([]);
});
