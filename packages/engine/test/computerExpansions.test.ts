import { expect, test } from 'vitest';
import { clashIn, OFFERED_FACTIONS, UNDRAFTED } from '../src/index.ts';
import { finish } from './computers.ts';

/* A file of its own, so that whole games can be shared out among the jobs of a check. */

test.each([
  ['winter', null],
  ['lake', 'ferryMoved'],
  ['mountain', 'pathOpened'],
  ['marsh', null],
  ['gorge', null],
])(
  'and on the %s map, where they use what is there',
  (map, sign) => {
    const used = finish(['marquise', 'vagabond', 'eyrie'], { map });
    if (sign) expect(used).toContain(sign);
  },
  180_000,
);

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

test.each([
  { map: 'autumn', factions: ['marquise', 'eyrie', 'duchy', 'cult', 'alliance'] },
  { map: 'marsh', factions: ['keepers', 'corvid', 'hundreds', 'riverfolk', 'council', 'diaspora'] },
])(
  'and with a table of $factions.length on the $map map',
  ({ map, factions }) => {
    finish(factions, { map });
  },
  180_000,
);

test('and with bandits and the Exile, who is never there with a Vagabond', () => {
  finish(['eyrie', 'alliance', 'marquise'], { hirelings: ['bandits', 'exile', 'roamers'] });
}, 180_000);

test.each([
  [3, ['riverfolk', 'corvid', 'hundreds', 'eyrie']],
  [4, OFFERED_FACTIONS.filter((id) => !clashIn([id, 'vagabond']))],
])(
  'and after a draft among %i (Law 19)',
  (players, from) => {
    const used = finish(
      Array.from({ length: players }, () => UNDRAFTED),
      { advanced: { from } },
    );
    expect(used).toContain('factionDrafted');
  },
  180_000,
);
