import { expect, test } from 'vitest';
import { namesFor, newGame } from '../test/fixtures.ts';
import { addressing, spoken } from './you.ts';

const names = addressing(namesFor(newGame(2)), 0);
const [you, other] = [names.seat(0), names.seat(1)];

test.each([
  [`${other} gave ${you} Root Tea (Mouse).`, `${other} gave you Root Tea (Mouse).`],
  [`${you} moved their pawn from Fox 1 to Fox 6.`, 'You moved your pawn from Fox 1 to Fox 6.'],
  [`Aid: ${you} added a card to their supporters.`, 'Aid: you added a card to your supporters.'],
  [
    `${you} discarded Ambush! (Fox) and Root Tea (Mouse) from their supporters.`,
    'You discarded Ambush! (Fox) and Root Tea (Mouse) from your supporters.',
  ],
  [`${other} showed ${you} their hand.`, `${other} showed you their hand.`],
  [`${other} moved 2 of ${you}'s warriors.`, `${other} moved 2 of your warriors.`],
  [`${you}'s Despot was deposed.`, 'Your Despot was deposed.'],
  [
    `${other}'s relationship with ${you} is now Friendly 1.`,
    `${other}'s relationship with you is now Friendly 1.`,
  ],
  [
    `Dice: 2 and 1. ${other} attacks for 2 hits (includes 1 extra, because ${you} is defenseless). ${you} defends for 0 hits.`,
    `Dice: 2 and 1. ${other} attacks for 2 hits (includes 1 extra, because you are defenseless). You defend for 0 hits.`,
  ],
  [`${other} deals 1 hit, ${you} deals 2 hits.`, `${other} deals 1 hit, you deal 2 hits.`],
  [
    `Outrage in Fox 1: ${you} owes ${other} a matching card.`,
    `Outrage in Fox 1: you owe ${other} a matching card.`,
  ],
  [
    `${you} no longer scores points, and wins by dominance.`,
    'You no longer score points, and win by dominance.',
  ],
  [`${other} committed 1 fund (${you}'s).`, `${other} committed 1 fund (yours).`],
  [`Turn 3: ${you}`, 'Turn 3: you'],
])('%s', (text, said) => {
  expect(spoken(text)).toBe(said);
});

test('who only watches reads names', () => {
  const plain = namesFor(newGame(2));
  expect(addressing(plain, null).seat(0)).toBe(plain.seat(0));
});

test('the names of hirelings are read as part of a sentence', () => {
  const log = addressing({ ...names, faction: (seat) => ['patrol', 'spies'][seat] ?? '' }, 2);
  const [patrol, spies] = [log.seat(0), log.seat(1)];
  expect(spoken(`${patrol} attacked ${spies} in Fox 1.`)).toBe(
    'The Forest Patrol attacked the Corvid Spies in Fox 1.',
  );
  expect(spoken(`${patrol} attacks for 1 hit. ${spies} defends for 0 hits.`)).toBe(
    'The Forest Patrol attacks for 1 hit. The Corvid Spies defend for 0 hits.',
  );
  expect(spoken(`${log.seat(2)} moved 2 of ${spies}'s warriors.`)).toBe(
    "You moved 2 of the Corvid Spies' warriors.",
  );
});
