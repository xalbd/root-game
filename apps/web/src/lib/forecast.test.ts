import type { BattleForecast } from '@root/engine';
import { expect, test } from 'vitest';
import { battleNotes, rangeOf, rangeText } from './forecast.ts';
import type { Names } from './names.ts';

const names = { seat: () => 'Bob', card: (c: string) => c } as unknown as Names;
const none: BattleForecast = {
  rolled: { attacker: 3, defender: 1 },
  extra: { attacker: [], defender: [] },
  defenseless: false,
  swappedBy: null,
  helpers: [],
  mayAmbush: true,
  held: 0,
  cards: [],
};

test('says how many hits each side may deal', () => {
  const text = (f: BattleForecast) => [rangeOf(f, 'attacker'), rangeOf(f, 'defender')].map(rangeText);
  expect(text(none)).toEqual(['0 to 3 hits', '0 to 1 hit']);
  const sure = { ...none, rolled: { attacker: 1, defender: 0 }, defenseless: true };
  expect(text(sure)).toEqual(['1 to 2 hits', '0 hits']);
  const commander = { attacker: [{ name: 'Commander', count: 1 }], defender: [] };
  expect(text({ ...sure, extra: commander })).toEqual(['2 to 3 hits', '0 hits']);
});

test('says what an ally would add', () => {
  const alone = { ...none, rolled: { attacker: 1, defender: 1 }, defenseless: true };
  expect(battleNotes({ ...alone, helpers: [{ seat: 2, rolled: 3 }] }, 0, 1, names)[0]).toBe(
    'If Bob fights with you, you deal 1 to 4 hits.',
  );
});

test('says who else fights, and what banishing means', () => {
  const guarded = { ...none, joins: [{ seat: 2, side: 'defender' as const, count: 2 }] };
  expect(battleNotes(guarded, 0, 1, names)[0]).toBe(
    '2 warriors of Bob must defend Bob too, and take hits last.',
  );
  expect(battleNotes({ ...none, banishes: true }, 0, 1, names)[0]).toMatch(/^Your hits move Bob's warriors/);
});

test('an ambush deals one hit less to whoever ignores the first (Law 14.7.7)', () => {
  const stubborn = { ...none, held: 2, shields: { attacker: 'Stubborn' } };
  expect(battleNotes(stubborn, 0, 1, names).at(-1)).toBe(
    'An ambush would deal you 1 hit first. Bob holds 2 cards.',
  );
});

test('says what else counts, and never whether an ambush is held', () => {
  expect(battleNotes(none, 0, 1, names)).toEqual(['You get the higher roll.']);
  const all: BattleForecast = {
    ...none,
    extra: { attacker: [{ name: 'Commander', count: 1 }], defender: [] },
    defenseless: true,
    swappedBy: 'Guerrilla War',
    held: 2,
    cards: [{ seat: 1, card: 'Sappers' }],
  };
  expect(battleNotes(all, 0, 1, names)).toEqual([
    'Commander gives you +1.',
    'Bob is defenseless, which gives you +1.',
    'Bob gets the higher roll (Guerrilla War).',
    'Bob may use Sappers.',
    'An ambush would deal you 2 hits first. Bob holds 2 cards.',
  ]);
  expect(battleNotes({ ...all, ambushes: [] }, 0, 1, names)).toContain(
    'Bob holds no ambush for this clearing.',
  );
  expect(battleNotes({ ...all, ambushes: ['ambush-fox-1'] }, 0, 1, names).at(-1)).toMatch(
    /^Bob can play ambush-fox-1, which would deal you 2 hits first\.$/,
  );
  expect(battleNotes({ ...all, mayAmbush: false }, 0, 1, names)).toContain("Bob can't ambush you.");
});

test('says who else may lend the defender swords (Law 26.5.2)', () => {
  const lent = { ...none, enlists: [{ seat: 2, rolled: 3 }] };
  expect(battleNotes(lent, 0, 1, names)[0]).toBe('Bob can enlist Bob, and then deals 0 to 3 hits.');
  expect(battleNotes(lent, 2, 1, names)[0]).toBe('Bob can enlist you, and then deals 0 to 3 hits.');
});

test('names who attacks if it is somebody else (Law 26.4.2)', () => {
  const forced = { ...none, attacker: 2, defenseless: true };
  expect(battleNotes(forced, 0, 1, names)).toEqual([
    'Bob is defenseless, which gives Bob +1.',
    'Bob gets the higher roll.',
  ]);
});
