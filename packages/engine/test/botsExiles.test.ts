import { expect, test } from 'vitest';
import { getDeck } from '../src/content/index.ts';
import { STANDARD } from '../src/game.ts';
import { type FactionId, findCard } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

/** Random players with the Exiles and Partisans deck, whose lasting cards start in play so that all of them matter. */
const TABLES: FactionId[][] = [
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy', 'corvid'],
  ['hundreds', 'keepers', 'council', 'marquise'],
  ['knaves', 'marquise', 'diaspora', 'cult'],
  ['eyrie', 'hundreds', 'vagabond', 'riverfolk'],
];

test('every effect of the deck has a module', () => {
  for (const card of getDeck('exiles'))
    if (card.kind === 'effect') expect(Object.keys(realCardRules.effects)).toContain(card.effect);
});

test.each(TABLES)(
  'random players finish every game (%s, %s, %s, %s)',
  (...factions) => {
    for (let seed = 1; seed <= 6; seed++) {
      const start = autumnGame(factions, seed, { ...STANDARD, deck: 'exiles' });
      const scores = (card: string) => !card.startsWith('dominance');
      start.deck = start.deck.filter(scores);
      start.hands = start.hands.map((hand) => hand.filter(scores));
      start.deck = start.deck.filter((card, i) => {
        if (findCard(card)?.kind !== 'effect') return true;
        start.seats[i % factions.length]?.play.push(card);
        return false;
      });
      playBots(realCardRules, start, seed, MAX_STEPS);
    }
  },
  300_000,
);
