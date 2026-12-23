import { expect, test } from 'vitest';
import { factionUi } from '../index.ts';

const names = (keep: string | null, settingUp = false) =>
  factionUi('marquise')
    .abilities?.({ keep }, settingUp)
    .map((a) => a.name);

test('law 6.2.2 and 6.2.3: without the keep there are no Field Hospitals, but before it is placed nothing is lost', () => {
  expect(names('a1')).toEqual(['The Keep', 'Field Hospitals']);
  expect(names(null)).toEqual(['The keep is gone']);
  expect(names(null, true)).toEqual(['The Keep', 'Field Hospitals']);
});
