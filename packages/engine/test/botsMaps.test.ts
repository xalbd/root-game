import { expect, test } from 'vitest';
import { STANDARD } from '../src/game.ts';
import { type FactionId, type GameEvent, MAPS } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

/** Random players on every map of the expansions, and what it is that only happens there. */
const TABLES: FactionId[][] = [
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy', 'corvid'],
  ['hundreds', 'keepers', 'council', 'diaspora'],
  ['knaves', 'marquise', 'riverfolk', 'diaspora'],
  ['vagabond', 'keepers'],
  ['riverfolk', 'eyrie', 'hundreds'],
];
const SIGNS: Record<string, GameEvent['type']> = { lake: 'ferryMoved', mountain: 'pathOpened' };

test.each(MAPS.map((m) => m.id).filter((id) => id !== 'autumn'))(
  'random players finish every game on the %s map',
  (map) => {
    const seen = new Set<string>();
    for (const factions of TABLES)
      for (let seed = 1; seed <= 3; seed++) {
        const start = autumnGame(factions, seed, { ...STANDARD, map });
        for (const e of playBots(realCardRules, start, seed, 2 * MAX_STEPS).events) seen.add(e);
      }
    const sign = SIGNS[map];
    if (sign) expect(seen).toContain(sign);
  },
  300_000,
);
