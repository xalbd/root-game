import { expect, test } from 'vitest';
import { copyOf } from '../src/core/copy.ts';
import { forget, remember, remembered, remembering } from '../src/core/memory.ts';
import { rules, setUp } from '../src/index.ts';

const g = { s: setUp(['marquise', 'eyrie'], [1, 2, 3, 4]), rules };

test('an answer is kept until something changes, and only for the state in progress', () => {
  let asked = 0;
  const ask = (game = g) => remembered(game, 'key', () => ++asked);
  remembering(g.s, rules, () => {
    expect([ask(), ask()]).toEqual([1, 1]);
    forget();
    expect(ask()).toBe(2);
    // Another state is never mixed up with this one, even if it looks the same.
    expect(ask({ s: copyOf(g.s), rules })).toBe(3);
  });
  expect([ask(), ask()]).toEqual([4, 5]);
});

test('the check that the random games use finds an answer that is out of date', () => {
  let answer = 'before';
  remember('checked');
  try {
    remembering(g.s, rules, () => {
      const ask = () => remembered(g, 'key', () => answer);
      ask();
      answer = 'after';
      expect(ask).toThrow('remembered "before" for key');
    });
  } finally {
    remember('on');
  }
});

test('a copy is equal and shares nothing', () => {
  const copy = copyOf(g.s);
  expect(copy).toStrictEqual(structuredClone(g.s));
  copy.board.c1 = { warriors: {}, buildings: [], tokens: [], ruin: null };
  copy.seats[0]?.items.push({ id: 'x', item: 'tea', exhausted: false, damaged: false });
  expect(g.s).toEqual(setUp(['marquise', 'eyrie'], [1, 2, 3, 4]));
});
