import { expect, test } from 'vitest';
import { STANDARD } from '../src/game.ts';
import { type FactionId, LANDMARKS, MAPS } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const TABLES: FactionId[][] = [
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy', 'corvid'],
  ['hundreds', 'keepers', 'council', 'marquise'],
  ['knaves', 'marquise', 'diaspora', 'cult'],
];
const seen = new Set<string>();

/** Each with another landmark next to it, on one map after the other. */
test.each(LANDMARKS.map(({ id }, i) => [id, i] as const))(
  'random players finish every game with %s',
  (id, i) => {
    TABLES.forEach((factions, n) => {
      for (const seed of [1, 2]) {
        const map = MAPS[(i + n + seed) % MAPS.length]?.id ?? 'autumn';
        const other = LANDMARKS[(i + n + seed) % LANDMARKS.length]?.id ?? id;
        const from = [...new Set([id, other])];
        const landmarks = { count: from.length === 1 ? 1 : 2, from } as const;
        const start = autumnGame(factions, seed, { ...STANDARD, map, landmarks });
        const scores = (card: string) => !card.startsWith('dominance');
        start.deck = start.deck.filter(scores);
        start.hands = start.hands.map((hand) => hand.filter(scores));
        for (const e of playBots(realCardRules, start, seed, MAX_STEPS).events) seen.add(e);
      }
    });
  },
  300_000,
);
test('everything that only landmarks do has happened in them', () => {
  for (const e of ['landmarksDealt', 'landmarkPlaced', 'marketStocked', 'marketSwapped', 'warriorsReturned'])
    expect(seen).toContain(e);
});
