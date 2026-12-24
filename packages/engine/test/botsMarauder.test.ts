import { expect, test } from 'vitest';
import { type FactionId, type GameEvent, type GameState, MOOD_IDS } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const HUNDREDS_TABLES: FactionId[][] = [
  ['hundreds', 'marquise'],
  ['eyrie', 'hundreds'],
  ['mice', 'hundreds', 'cats'],
  ['hundreds', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'hundreds'],
  ['corvid', 'duchy', 'vagabond', 'hundreds'],
];
const KEEPERS_TABLES: FactionId[][] = [
  ['keepers', 'marquise'],
  ['eyrie', 'keepers'],
  ['mice', 'keepers', 'cats'],
  ['keepers', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'keepers'],
  ['hundreds', 'corvid', 'keepers', 'duchy'],
];

test('random players finish every game with the Lord of the Hundreds', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of HUNDREDS_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.type === 'moodChosen') seen.add(`mood ${e.event.mood}`);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'piecesRemoved') for (const p of e.pieces) seen.add(`${p.name} lost`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('hundreds.') && k !== 'hundreds.muster').toSorted()).toEqual([
    'hundreds.advance',
    'hundreds.anoint',
    'hundreds.corner',
    'hundreds.jubilant',
    'hundreds.lavish',
    'hundreds.loot',
    'hundreds.mood',
    'hundreds.overflow',
    'hundreds.spoils',
    'hundreds.spread',
    'hundreds.trade',
  ]);
  for (const mood of MOOD_IDS) expect(seen).toContain(`mood ${mood}`);
  for (const x of ['Raze', 'Incite', 'Anoint', 'Looters', 'Lavish', 'Stubborn', 'Build', 'warlord lost'])
    expect(seen).toContain(x);
}, 180_000);

test('random players finish every game with the Keepers in Iron', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of KEEPERS_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction' && e.event.type === 'retainerMoved')
            seen.add(e.event.to === null ? 'retainer lost' : 'retainer shifted');
          if (e.type === 'piecesMoved' && e.pieces.some((p) => p.kind === 'token')) seen.add('relic moved');
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  // A second relic in one go is too rare, and is tested in keepers.test.ts.
  expect([...kinds].filter((k) => k.startsWith('keepers.') && k !== 'keepers.recover').toSorted()).toEqual([
    'keepers.carry',
    'keepers.corner',
    'keepers.delve',
    'keepers.edge',
    'keepers.gather',
    'keepers.trophy',
  ]);
  for (const x of ['Encamp', 'Decamp', 'Delve', 'Recover', 'Live Off the Land', 'Prized Trophies'])
    expect(seen).toContain(x);
  for (const x of ['retainer lost', 'retainer shifted', 'relic moved']) expect(seen).toContain(x);
}, 180_000);
