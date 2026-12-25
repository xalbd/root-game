import { expect, test } from 'vitest';
import {
  EXPANSIONS,
  isFactionIn,
  isInBoxes,
  MAPS,
  OFFERED_FACTIONS,
  STANDARD,
  setUp,
  UNDRAFTED,
} from '../src/index.ts';
import { Play } from './play.ts';

const SEED = [1, 2, 3, 4] as const;
const charactersOffered = (boxes: string[] | null) => {
  const p = new Play(setUp(['vagabond', 'marquise'], [...SEED], { ...STANDARD, ...(boxes && { boxes }) }));
  p.until('vagabond.character');
  return p.options();
};

test('the base game has four factions, two maps and three characters, and boxes add to them', () => {
  const factions = (boxes: string[] | null) => OFFERED_FACTIONS.filter((id) => isFactionIn(boxes, id));
  const maps = (boxes: string[] | null) => MAPS.map((m) => m.id).filter((id) => isInBoxes(boxes, 'maps', id));
  expect(factions([]).toSorted()).toEqual(['alliance', 'eyrie', 'marquise', 'vagabond']);
  expect(maps([]).toSorted()).toEqual(['autumn', 'winter']);
  expect(charactersOffered([]).toSorted()).toEqual(['ranger', 'thief', 'tinker']);
  expect(factions(['underworld'])).toHaveLength(6);
  expect(maps(['underworld'])).toHaveLength(4);
  expect(charactersOffered(['riverfolk'])).toHaveLength(6);
  // With every box, only the Vagabond Pack is missing.
  const every = EXPANSIONS.map((x) => x.id);
  expect(factions(every)).toEqual(factions(null));
  expect(maps(every)).toEqual(maps(null));
  expect(charactersOffered(every)).toHaveLength(9);
  expect(charactersOffered(null)).toHaveLength(12);
});

test('a Clockwork bot comes with the faction it stands for', () => {
  expect(isFactionIn([], 'clockwork-eyrie')).toBe(true);
  expect(isFactionIn([], 'clockwork-duchy')).toBe(false);
  expect(isFactionIn(['underworld'], 'clockwork-duchy')).toBe(true);
});

test('nothing from another box can be set up', () => {
  const start = (factions: string[], more = {}) =>
    setUp(factions, [...SEED], { ...STANDARD, boxes: ['underworld'], ...more });
  expect(() => start(['marquise', 'duchy'], { map: 'lake' })).not.toThrow();
  expect(() => start(['marquise', 'cult'])).toThrow('not in the boxes');
  expect(() => start(['marquise', 'eyrie'], { map: 'gorge' })).toThrow('not in the boxes');
  expect(() =>
    start([UNDRAFTED, UNDRAFTED], { advanced: { from: ['marquise', 'eyrie', 'cult', 'duchy', 'corvid'] } }),
  ).toThrow('not in the boxes');
});
