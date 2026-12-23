import { CHARACTERS, OFFERED_FACTIONS } from '@root/engine';
import { expect, test } from 'vitest';
import { LEADERS } from '../factions/eyrie/words.ts';
import { vagabondGame } from '../test/fixtures.ts';
import { cardArt, headsArt, itemArt, stripArt } from './art.ts';
import { ITEMS_IN_TEXT } from './names.ts';

test('there is a picture of every card, quest, leader, character, item and faction board, and no other', () => {
  const { hands, deck, seats } = vagabondGame().state;
  const cards = [...hands.flat(), ...deck];
  const quests = ['questDeck', 'quests'].flatMap((pile) => seats[0]?.piles[pile] ?? []);
  expect(cards).toHaveLength(54);
  expect(quests).toHaveLength(15);
  const needed = [
    ...[...cards, ...quests, ...Object.keys(LEADERS), ...Object.keys(CHARACTERS)].map(cardArt),
    ...(Object.keys(ITEMS_IN_TEXT) as (keyof typeof ITEMS_IN_TEXT)[]).map(itemArt),
    ...OFFERED_FACTIONS.flatMap((id) => [stripArt(id), headsArt(id)]),
  ];
  const files = Object.keys(import.meta.glob('../../public/art/**/*.webp'));
  expect(files.map((f) => f.replace('../../public', '')).toSorted()).toEqual([...new Set(needed)].toSorted());
});
