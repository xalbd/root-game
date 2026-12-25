import { expect, test } from 'vitest';
import { clashIn, OFFERED_FACTIONS, UNDRAFTED } from '../src/index.ts';
import { finish } from './computers.ts';

/* A file of its own, so that whole games can be shared out among the jobs of a check. */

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
