import { allCards, CAPTAIN_IDS, CHARACTERS, MINISTER_IDS, MOOD_IDS, OFFERED_FACTIONS } from '@root/engine';
import { expect, test } from 'vitest';
import { LEADERS } from '../factions/eyrie/words.ts';
import { factionUi } from '../factions/index.ts';
import { captainCard } from '../factions/knaves/words.ts';
import { vagabondGame } from '../test/fixtures.ts';
import {
  backArt,
  cardArt,
  cardBackArt,
  headsArt,
  itemArt,
  landmarkArt,
  portraitArt,
  stripArt,
} from './art.ts';
import { ITEMS_IN_TEXT } from './names.ts';

test('there is a picture of every card, quest, leader, character, minister, mood, Captain, item, landmark and faction board, and no other', () => {
  const { hands, deck, seats } = vagabondGame().state;
  const cards = [...hands.flat(), ...deck];
  const quests = ['questDeck', 'quests'].flatMap((pile) => seats[0]?.piles[pile] ?? []);
  expect(cards).toHaveLength(54);
  expect(quests).toHaveLength(15);
  const needed = [
    ...[
      ...cards,
      ...quests,
      ...Object.keys(LEADERS),
      ...Object.keys(CHARACTERS),
      ...MINISTER_IDS,
      ...MOOD_IDS,
      ...CAPTAIN_IDS.map(captainCard),
      'faithful-retainer',
      'pond',
      'back-frog',
      ...allCards()
        .filter((card) => card.suit === 'frog')
        .map((card) => card.id),
    ].map(cardArt),
    ...(Object.keys(ITEMS_IN_TEXT) as (keyof typeof ITEMS_IN_TEXT)[]).map(itemArt),
    ...OFFERED_FACTIONS.flatMap((id) => [stripArt(id), headsArt(id), portraitArt(id)]),
    ...OFFERED_FACTIONS.filter((id) => factionUi(id).hasBack).map(backArt),
    cardBackArt,
    landmarkArt('ferry'),
    landmarkArt('tower'),
    // In styles.css.
    ...['birdsong', 'daylight', 'evening'].map((phase) => `/art/phases/${phase}.webp`),
  ];
  const files = Object.keys(import.meta.glob('../../public/art/**/*.webp'));
  expect(files.map((f) => f.replace('../../public', '')).toSorted()).toEqual([...new Set(needed)].toSorted());
});
