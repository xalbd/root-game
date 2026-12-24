import { expect, test } from 'vitest';
import { CAPTAIN_IDS, DEEDS, type FactionId, type GameEvent, type GameState, getCard } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const COUNCIL_TABLES: FactionId[][] = [
  ['council', 'marquise'],
  ['eyrie', 'council'],
  ['mice', 'council', 'cats'],
  ['council', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'council'],
  ['hundreds', 'corvid', 'council', 'duchy'],
  ['keepers', 'council', 'marquise'],
];
const DIASPORA_TABLES: FactionId[][] = [
  ['diaspora', 'marquise'],
  ['eyrie', 'diaspora'],
  ['mice', 'diaspora', 'cats'],
  ['diaspora', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'diaspora'],
  ['hundreds', 'corvid', 'diaspora', 'duchy'],
  ['keepers', 'diaspora', 'council'],
];
const KNAVES_TABLES: FactionId[][] = [
  ['knaves', 'marquise'],
  ['eyrie', 'knaves'],
  ['mice', 'knaves', 'cats'],
  ['knaves', 'alliance', 'corvid'],
  ['cult', 'riverfolk', 'knaves'],
  ['hundreds', 'keepers', 'knaves', 'duchy'],
  ['diaspora', 'knaves', 'council'],
];

test('random players finish every game with the Twilight Council, and nobody else changes a governed clearing', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  const broken: string[] = [];
  for (const factions of COUNCIL_TABLES) {
    const seat = factions.indexOf('council');
    for (let seed = 1; seed <= 2; seed++) {
      const on = (s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction') seen.add(e.event.type);
        }
        // Law 17.2.3
        if (s.stack.some((f) => f.kind === 'battle')) return;
        if (events.some((e) => e.type === 'battleStarted' || e.type === 'battleEnded')) return;
        const isGoverned = (at: string) =>
          s.board[at]?.tokens.some((t) => t.name === 'governing') &&
          !events.some((e) => e.type === 'tokenTurned');
        for (const e of events) {
          if (e.type === 'piecesPlaced' && e.seat !== seat && isGoverned(e.at))
            broken.push(`placed ${e.name}`);
          if (e.type === 'piecesRemoved')
            for (const p of e.pieces)
              if (p.by !== seat && isGoverned(p.at)) broken.push(`removed ${p.name} (${factions[p.by]})`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...new Set(broken)]).toEqual([]);
  // Too rare to count on, and tested in council.test.ts: enough warriors lost to a die for a choice, and an attack that
  // banishes to more than one clearing. So is an attack on somebody else at an assembly.
  expect([...kinds].filter((k) => k.startsWith('council.') && k !== 'council.empowered').toSorted()).toEqual([
    'council.act',
    'council.adjourn',
    'council.convene',
    'council.corner',
    'council.entreated',
    'council.loyalists',
    'council.plea',
    'council.returned',
    'council.second',
  ]);
  for (const x of ['Agitate', 'Sleep', 'Inspire', 'entreated', 'empowered']) expect(seen).toContain(x);
}, 180_000);

test('random players finish every game with the Lilypad Diaspora and its frog cards', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of DIASPORA_TABLES) {
    for (let seed = 1; seed <= 2; seed++) {
      const on = (s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'abilityUsed' && e.card) seen.add(getCard(e.card).name);
          if (e.type === 'cardCrafted') seen.add(getCard(e.card).name);
        }
        // Law 16.2.1
        for (const { tokens } of Object.values(s.board))
          expect(tokens.filter((t) => ['peaceful', 'militant'].includes(t.name)).length).toBeLessThan(2);
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  // The rest is too rare to count on, and tested in diaspora.test.ts.
  for (const k of ['home', 'retaliate', 'negotiate', 'muster']) expect(kinds).toContain(`diaspora.${k}`);
  for (const k of ['settlers', 'agitators', 'militias', 'assimilationists', 'advocates'])
    expect(kinds).toContain(`frogs.${k}`);
  expect(kinds).toContain('card.draw');
  for (const x of ['Rally', 'Reconcile', 'Settle', 'Provoke', 'Retaliate', 'Integrate'])
    expect(seen).toContain(x);
  for (const x of ['Negotiations', 'Fears Come to Pass', 'Frog Partisans', 'Companions', 'Stewards'])
    expect(seen).toContain(x);
}, 180_000);

test('random players finish every game with the Knaves of the Deepwood', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of KNAVES_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction' && e.event.type === 'readied') seen.add(`${e.event.captain}`);
        }
        // Law 18.2.3
        for (const { tokens } of Object.values(s.board))
          expect(tokens.filter((t) => t.name === 'acclaim').length).toBeLessThan(2);
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('knaves.')).toSorted()).toEqual([
    'knaves.away',
    'knaves.captain',
    'knaves.charge',
    'knaves.dash',
    'knaves.flight',
    'knaves.forest',
    'knaves.release',
    'knaves.serve',
    'knaves.thief',
    'knaves.tie',
    'knaves.trick',
  ]);
  for (const captain of CAPTAIN_IDS) expect(seen).toContain(captain);
  for (const { name } of Object.values(DEEDS)) expect(seen).toContain(name);
  for (const x of ['Filch', 'Run Away', 'Protect the Weak', 'Adventurer', 'Gladiator', 'Tinker'])
    expect(seen).toContain(x);
  for (const x of ['prisoners', 'acclaim']) expect(seen).toContain(x);
}, 180_000);
