import { expect, test } from 'vitest';
import { cardsInText } from './cardsInText.ts';

test('finds the cards and quests that a sentence names', () => {
  const parts = cardsInText('Ann discarded Ambush! (Fox) and Stand and Deliver! (Fox).');
  expect(parts.map((p) => p.text)).toEqual([
    'Ann discarded ',
    'Ambush! (Fox)',
    ' and ',
    'Stand and Deliver! (Fox)',
    '.',
  ]);
  expect(parts.map((p) => p.card?.replace(/-\d+$/, ''))).toEqual([
    undefined,
    'ambush-fox',
    undefined,
    'stand-and-deliver-fox',
    undefined,
  ]);
  expect(cardsInText('Eve added Escort (Mouse) to their open quests.')[1]?.card).toBe('escort-mouse');
});

test('leaves everything else alone', () => {
  expect(cardsInText('Bob drew 2 cards.')).toEqual([{ text: 'Bob drew 2 cards.', card: undefined }]);
});
