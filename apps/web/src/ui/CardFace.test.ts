import { getCard } from '@root/engine';
import { expect, test } from 'vitest';
import { craftText } from './CardFace.tsx';

test('says what a card gives and which crafting it uses up', () => {
  expect(craftText(getCard('tax-collector-fox-1'))).toMatch(
    /\. Uses up crafting this turn: fox, rabbit, mouse\.$/,
  );
  expect(craftText(getCard('ambush-bird-1'))).not.toContain('Uses up');
});
