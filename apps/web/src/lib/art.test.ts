import {
  allCards,
  CAPTAIN_IDS,
  CHARACTERS,
  CLOCKWORK,
  EXPANSIONS,
  LANDMARKS,
  MINISTER_IDS,
  MOOD_IDS,
  OFFERED_FACTIONS,
  OFFERED_HIRELINGS,
} from '@root/engine';
import { expect, test } from 'vitest';
import { charactersOf, levelOf, traitsOf } from '../factions/clockwork/choice.ts';
import { LEADERS } from '../factions/eyrie/words.ts';
import { factionUi } from '../factions/index.ts';
import { captainCard } from '../factions/knaves/words.ts';
import { vagabondGame } from '../test/fixtures.ts';
import {
  backArt,
  boxArt,
  cardArt,
  cardBackArt,
  headsArt,
  hirelingCard,
  itemArt,
  landmarkArt,
  landmarkCard,
  portraitArt,
  setupCard,
  stripArt,
} from './art.ts';
import { ITEMS_IN_TEXT } from './names.ts';

test('there is a picture of every card, quest, leader, character, minister, mood, Captain, item, landmark, hireling, printed piece, faction board, box and Clockwork bot, and no other', () => {
  const { seats } = vagabondGame().state;
  const quests = ['questDeck', 'quests'].flatMap((pile) => seats[0]?.piles[pile] ?? []);
  expect(quests).toHaveLength(15);
  const needed = [
    ...[
      ...quests,
      ...Object.keys(LEADERS),
      ...Object.keys(CHARACTERS),
      ...MINISTER_IDS,
      ...MOOD_IDS,
      ...CAPTAIN_IDS.map(captainCard),
      'faithful-retainer',
      'pond',
      'back-frog',
      ...allCards().map((card) => card.id),
    ].map(cardArt),
    ...(Object.keys(ITEMS_IN_TEXT) as (keyof typeof ITEMS_IN_TEXT)[]).map(itemArt),
    ...OFFERED_FACTIONS.flatMap((id) => [
      stripArt(id),
      headsArt(id),
      portraitArt(id),
      cardArt(setupCard(id)),
    ]),
    ...OFFERED_FACTIONS.filter((id) => factionUi(id).hasBack).map(backArt),
    cardBackArt,
    ...['base', ...EXPANSIONS.map((x) => x.id)].map(boxArt),
    ...LANDMARKS.flatMap(({ id }) => [landmarkArt(id), cardArt(landmarkCard(id))]),
    ...OFFERED_HIRELINGS.flatMap(({ front, demoted }) => [front, demoted]).map((h) =>
      cardArt(hirelingCard(h.id)),
    ),
    ...CLOCKWORK.flatMap((id) => [
      portraitArt(id),
      ...[
        ...(['easy', 'challenging', 'nightmare'] as const).map((level) => levelOf(id, level)),
        ...traitsOf(id),
        ...charactersOf(id),
      ].flatMap((x) => (x.card ? [cardArt(x.card)] : [])),
    ]),
    ...[...OFFERED_FACTIONS, ...OFFERED_HIRELINGS.map((h) => h.front.id)]
      .flatMap((id) => Object.values(factionUi(id).pieces))
      .flatMap(({ icon }) => (typeof icon === 'object' && 'picture' in icon ? [icon.picture] : [])),
    // In styles.css.
    ...['birdsong', 'daylight', 'evening'].map((phase) => `/art/phases/${phase}.webp`),
  ];
  const files = Object.keys(import.meta.glob('../../public/art/**/*.webp'));
  expect(files.map((f) => f.replace('../../public', '')).toSorted()).toEqual([...new Set(needed)].toSorted());
});
