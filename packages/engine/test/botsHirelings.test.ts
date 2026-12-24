import { expect, test } from 'vitest';
import { STANDARD } from '../src/game.ts';
import { hirelings } from '../src/hirelings/index.ts';
import { type FactionId, HIRELINGS, MAPS } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const TABLES: FactionId[][] = [
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy', 'corvid'],
  ['hundreds', 'keepers', 'council', 'marquise'],
  ['knaves', 'marquise', 'diaspora', 'cult'],
  ['eyrie', 'vagabond'],
  ['alliance', 'hundreds', 'riverfolk'],
];
const ready = new Set(hirelings.map((h) => h.id));
const cards = HIRELINGS.filter((c) => ready.has(c.id) && ready.has(c.demoted.id));
const seen = new Set<string>();

/** Each with two others, on one map after the other. */
test.each(cards.map(({ id }, i) => [id, i] as const))(
  'random players finish every game with %s',
  (id, i) => {
    // Every other one, so that this file takes no longer than the others.
    TABLES.forEach((factions, n) => {
      const seed = i + 1;
      if ((i + n) % 2 === 0) {
        const map = MAPS[(i + n + seed) % MAPS.length]?.id ?? 'autumn';
        const from = [id, ...[1, 2].map((k) => cards[(i + k * (n + seed)) % cards.length]?.id ?? id)];
        const start = autumnGame(factions, seed, { ...STANDARD, map, hirelings: [...new Set(from)] });
        const scores = (card: string) => !card.startsWith('dominance');
        start.deck = start.deck.filter(scores);
        start.hands = start.hands.map((hand) => hand.filter(scores));
        for (const e of playBots(realCardRules, start, seed, MAX_STEPS).events) seen.add(e);
      }
    });
  },
  300_000,
);
test('everything that only hirelings do has happened in them', () => {
  for (const e of ['hirelingEarned', 'hirelingHired', 'hirelingTired']) expect(seen).toContain(e);
});
