import { OFFERED_FACTIONS } from '@root/engine';
import { expect, test } from 'vitest';
import { factionUi } from '../factions/index.ts';
import { BASICS } from './basics.ts';

const LAW_CHAPTER = {
  marquise: '6',
  eyrie: '7',
  alliance: '8',
  vagabond: '9',
  cult: '10',
  riverfolk: '11',
  duchy: '12',
  corvid: '13',
  hundreds: '14',
  keepers: '15',
  council: '17',
  diaspora: '16',
  knaves: '18',
} as Record<string, string>;

test.each(OFFERED_FACTIONS)('the rules sheet says how the %s score, from their own chapter', (id) => {
  const { basics = [], scores = [] } = factionUi(id);
  expect(scores.length).toBeGreaterThan(0);
  expect(basics.map((b) => b.title).slice(0, 3)).toEqual(['Points', 'Your turn', 'Good to know']);
  for (const { law } of basics) expect(law.split('.')[0]).toBe(LAW_CHAPTER[id]);
  // Whoever plays the faction reads this beside their first turns.
  for (const { text } of basics) expect(text).not.toMatch(/\bthey (score|rule|flip|recover)\b/);
});

test('every rule on the sheet can be looked up', () => {
  for (const { law } of BASICS) expect(law).toMatch(/^[1-4]\.\d/);
});

test.each(OFFERED_FACTIONS)('what the actions of the %s do is explained, from their own chapter', (id) => {
  const { explains = {}, actions } = factionUi(id);
  expect(Object.keys(explains).length).toBeGreaterThan(4);
  for (const [action, { law }] of Object.entries(explains)) {
    expect(actions).toHaveProperty(action);
    // The characters of the Vagabond have one of their own.
    if (id !== 'vagabond' || !law.startsWith('26.')) expect(law.split('.')[0]).toBe(LAW_CHAPTER[id]);
  }
});

test.each(OFFERED_FACTIONS)(
  'what the parts of the board of the %s are for is explained, with its Law',
  (id) => {
    const { parts = {} } = factionUi(id);
    expect(Object.keys(parts)).not.toEqual([]);
    for (const { law } of Object.values(parts)) expect(['4', LAW_CHAPTER[id]]).toContain(law.split('.')[0]);
  },
);
