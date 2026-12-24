import { expect, test } from 'vitest';
import type { FactionId, GameEvent, GameState } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const CULT_TABLES: FactionId[][] = [
  ['cult', 'marquise'],
  ['eyrie', 'cult'],
  ['cult', 'birds'],
  ['mice', 'cult', 'cats'],
  ['cult', 'alliance', 'vagabond'],
  ['marquise', 'eyrie', 'vagabond', 'cult'],
];
const RIVERFOLK_TABLES: FactionId[][] = [
  ['riverfolk', 'marquise'],
  ['eyrie', 'riverfolk'],
  ['mice', 'riverfolk', 'cats'],
  ['riverfolk', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'marquise'],
  ['marquise', 'eyrie', 'vagabond', 'riverfolk'],
];

test('random players finish every game with the Lizard Cult', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of CULT_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) if (e.type === 'named') seen.add(e.name);
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect(kinds).toContain('cult.crusade');
  for (const x of ['Crusade', 'Convert', 'Sanctify', 'Fear of the Faithful']) expect(seen).toContain(x);
}, 180_000);

test('random players finish every game with the Riverfolk Company', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of RIVERFOLK_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'battleJoined') seen.add(e.type);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction' && e.event.service) seen.add(`${e.event.type} ${e.event.service}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('riverfolk.')).toSorted()).toEqual([
    'riverfolk.disruption',
    'riverfolk.firstPrices',
    'riverfolk.pay',
    'riverfolk.prices',
    'riverfolk.services',
    'riverfolk.start',
  ]);
  for (const x of [
    'Trade Disruption',
    'Protectionism',
    'Export',
    'dividends',
    'battleJoined',
    'serviceBought card',
    'serviceBought boats',
    'serviceBought mercenaries',
  ]) {
    expect(seen).toContain(x);
  }
}, 180_000);
