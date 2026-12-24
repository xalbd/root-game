import { expect, test } from 'vitest';
import { type FactionId, type GameEvent, type GameState, PLOTS } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const DUCHY_TABLES: FactionId[][] = [
  ['duchy', 'marquise'],
  ['eyrie', 'duchy'],
  ['mice', 'duchy', 'cats'],
  ['duchy', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy'],
  ['marquise', 'eyrie', 'vagabond', 'duchy'],
];
const CORVID_TABLES: FactionId[][] = [
  ['corvid', 'marquise'],
  ['eyrie', 'corvid'],
  ['mice', 'corvid', 'cats'],
  ['corvid', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'corvid'],
  ['duchy', 'eyrie', 'vagabond', 'corvid'],
];

test('random players finish every game with the Underground Duchy', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of DUCHY_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.minister) seen.add(`${e.event.type} ${e.event.minister}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('duchy.')).toSorted()).toEqual([
    'duchy.again',
    'duchy.corner',
    'duchy.failure',
    'duchy.mayor',
    'duchy.minister',
  ]);
  for (const x of ['Dig', 'Foremole', 'Captain', 'Marshal', 'Brigadier', 'Banker', 'Mayor as Captain'])
    expect(seen).toContain(x);
  for (const x of ['duchess', 'baron', 'earl']) expect(seen).toContain(`swayed ${x}`);
}, 180_000);

test('random players finish every game with the Corvid Conspiracy', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of CORVID_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.plot) seen.add(`${e.event.type} ${e.event.plot}`);
          if (e.type === 'faction' && e.event.type === 'exposed') seen.add(`exposed ${e.event.isRight}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('corvid.') && k !== 'corvid.muster').toSorted()).toEqual([
    'corvid.expose',
    'corvid.scatter',
  ]);
  for (const what of ['plotted', 'flipped', 'plotLost'])
    for (const plot of PLOTS) expect(seen).toContain(`${what} ${plot}`);
  for (const x of ['Exert', 'exposed true', 'exposed false']) expect(seen).toContain(x);
}, 180_000);
