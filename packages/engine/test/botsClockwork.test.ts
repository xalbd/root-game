import { expect, test } from 'vitest';
import { CLOCKWORK, type FactionId, type Level, MAPS, rules, STANDARD } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const LEVELS: Level[] = ['easy', 'default', 'challenging', 'nightmare'];
/** People to play against each, none of whom it stands for. */
const OTHERS: Record<FactionId, FactionId[][]> = {
  'clockwork-marquise': [
    ['eyrie', 'alliance'],
    ['vagabond', 'cult'],
    ['corvid', 'riverfolk'],
    ['council', 'diaspora'],
    ['hundreds', 'keepers'],
  ],
  'clockwork-eyrie': [
    ['marquise', 'alliance'],
    ['vagabond', 'duchy'],
    ['cult', 'hundreds'],
    ['corvid', 'knaves'],
  ],
  'clockwork-alliance': [
    ['marquise', 'eyrie'],
    ['vagabond', 'corvid'],
    ['riverfolk', 'keepers'],
    ['duchy', 'council'],
  ],
  'clockwork-vagabot': [
    ['marquise', 'eyrie'],
    ['alliance', 'riverfolk'],
    ['keepers', 'hundreds'],
    ['corvid', 'cult'],
    ['diaspora', 'duchy'],
  ],
  'clockwork-corvid': [
    ['marquise', 'eyrie'],
    ['alliance', 'vagabond'],
    ['cult', 'duchy'],
    ['riverfolk', 'clockwork-marquise'],
    ['clockwork-vagabot', 'clockwork-alliance'],
    ['keepers', 'knaves'],
  ],
  'clockwork-cult': [
    ['marquise', 'eyrie'],
    ['alliance', 'vagabond'],
    ['corvid', 'duchy'],
    ['riverfolk', 'clockwork-marquise'],
    ['clockwork-corvid', 'clockwork-duchy'],
    ['hundreds', 'keepers'],
  ],
  'clockwork-riverfolk': [
    ['marquise', 'eyrie'],
    ['alliance', 'vagabond'],
    ['corvid', 'duchy'],
    ['clockwork-marquise', 'clockwork-eyrie'],
    ['clockwork-cult', 'clockwork-duchy'],
    ['clockwork-vagabot', 'clockwork-alliance'],
    ['hundreds', 'keepers'],
  ],
  'clockwork-duchy': [
    ['marquise', 'eyrie'],
    ['alliance', 'vagabond'],
    ['cult', 'corvid'],
    ['riverfolk', 'hundreds'],
    ['keepers', 'council'],
  ],
};

test.each(CLOCKWORK)(
  'random players finish every game against %s, with every trait and on every map',
  (bot) => {
    const traits = Object.keys(rules.factions[bot]?.automaton?.traits ?? {});
    expect(traits.length).toBeGreaterThan(0);
    for (const [i, others] of (OTHERS[bot] ?? []).entries())
      for (let seed = 1; seed <= 6; seed++) {
        const n = i * 6 + seed;
        const chosen = traits.filter((_, t) => (n >> (t % 3)) % 2 === (t % 2 ? 0 : 1));
        const start = autumnGame([...others, bot], seed, {
          ...STANDARD,
          map: MAPS[n % MAPS.length]?.id ?? 'autumn',
          clockwork: { [bot]: { level: LEVELS[n % 4] as Level, traits: chosen } },
        });
        playBots(realCardRules, start, seed, MAX_STEPS);
      }
  },
  300_000,
);
