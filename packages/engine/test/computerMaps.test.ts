import { expect, test } from 'vitest';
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
