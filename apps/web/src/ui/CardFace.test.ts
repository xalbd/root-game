import { getCard } from '@root/engine';
import { expect, test } from 'vitest';
import { craftText } from './CardFace.tsx';

test('says what a card gives and which crafting it uses up', () => {
  expect(craftText(getCard('tax-collector-fox-1'), 'marquise')).toMatch(
    /\. Uses up crafting this turn: fox, rabbit, mouse\.$/,
  );
  expect(craftText(getCard('ambush-bird-1'), 'marquise')).not.toContain('Uses up');
  expect(craftText(getCard('tax-collector-fox-1'), 'vagabond')).toMatch(/\. Exhausts 3 hammers\.$/);
});
