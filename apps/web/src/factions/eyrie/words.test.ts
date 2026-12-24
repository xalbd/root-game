import type { CardSuit, Column, EyrieSummary } from '@root/engine';
import { expect, test } from 'vitest';
import { doomedText } from './words.ts';

const order = (suit: CardSuit, stuck: boolean) => ({ card: null, suit, done: false, stuck });
const at = (current: Column | null) =>
  doomedText({
    current,
    decree: {
      recruit: [order('fox', true)],
      move: [],
      battle: [order('bird', true)],
      build: [order('rabbit', true), order('bird', true), order('fox', false)],
    },
  } as unknown as EyrieSummary);

test('names the orders still to come that would bring turmoil', () => {
  expect(at('move')).toBe(
    'Coming up, but not possible yet: battle in any clearing, build a roost in a rabbit clearing you rule. Prepare for it, or you fall into turmoil.',
  );
  expect(at('battle')).toContain('yet: build a roost in a rabbit clearing you rule.');
});

test('says nothing once the last column is reached, or on nobody’s turn', () => {
  expect(at('build')).toBeNull();
  expect(at(null)).toBeNull();
});
