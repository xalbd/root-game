import { expect, test } from 'vitest';
import { finish } from './computers.ts';

/* A file of its own, so that whole games can be shared out among the jobs of a check. */

test.each(['exiles', 'squires'])(
  'and with the %s deck',
  (deck) => {
    finish(['marquise', 'alliance', 'eyrie', 'vagabond'], { deck });
  },
  180_000,
);

test.each([
  ['blackmarket', 'rabbittown'],
  ['ferry', 'mousehold'],
  ['treetop', 'lostcity'],
  ['foxburrow', 'legendaryforge'],
])(
  'and with the landmarks %s and %s',
  (...from) => {
    finish(['eyrie', 'marquise', 'vagabond'], { landmarks: { count: 2, from } });
  },
  180_000,
);

test.each([
  ['protector', 'bearers', 'smugglers'],
  ['flotilla', 'band', 'spies'],
  ['prophets', 'vaults', 'patrol'],
])(
  'and with hirelings: %s, %s, %s',
  (...hirelings) => {
    const used = finish(['eyrie', 'alliance', 'vagabond'], { hirelings });
    for (const e of ['hirelingEarned', 'hirelingHired', 'hirelingTired']) expect(used).toContain(e);
  },
  180_000,
);

test('and with bandits and the Exile, who is never there with a Vagabond', () => {
  finish(['eyrie', 'alliance', 'marquise'], { hirelings: ['bandits', 'exile', 'roamers'] });
}, 180_000);

test('and with two Vagabonds (Law 9.7)', () => {
  finish(['vagabond', 'marquise', 'vagabond-2', 'eyrie']);
}, 180_000);
