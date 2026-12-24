import type { Rules } from './core/module.ts';
import { createRules } from './core/registry.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { effects } from './effects/index.ts';
import { factions, TOY_FACTIONS } from './factions/index.ts';
import { arrangePractice } from './factions/practice/index.ts';
import { landmarks } from './landmarks/index.ts';
import { sharedFrames } from './rules/index.ts';
import { newGame } from './rules/setup.ts';

export const SCHEMA = 3;
export const RULES_VERSION = 'm2';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** What the app plays by. */
export const rules: Rules = createRules(sharedFrames, factions, effects, landmarks);

/** Two of these that can't play together, or null (Law 18.2.1). */
export function clashIn(chosen: FactionId[]): { factions: [FactionId, FactionId]; law: string } | null {
  for (const id of chosen) {
    for (const [other, law] of Object.entries(rules.factions[id]?.notWith ?? {}))
      if (chosen.includes(other)) return { factions: [id, other], law };
  }
  return null;
}

/** Which map, deck and landmarks are on the table (Law 19.1, 19.2, 19.5). */
export type Table = Pick<GameState['setup'], 'map' | 'deck' | 'landmarks'>;
export const STANDARD: Table = { map: 'autumn', deck: 'base' };

/** Law 5.1. `chosen` is in turn order. */
export function setUp(chosen: FactionId[], seed: RngState, table: Table = STANDARD): GameState {
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 4 players');
  }
  if (new Set(chosen).size < chosen.length) throw new Error('two players have the same faction');
  const clash = clashIn(chosen);
  if (clash) throw new Error(`${clash.factions.join(' and ')} can't play together (Law ${clash.law})`);
  const setup = { ...table, factions: chosen, targetScore: 30 };
  const state = newGame(rules, setup, seed, { schema: SCHEMA, rulesVersion: RULES_VERSION });
  arrangePractice(state, TOY_FACTIONS);
  return state;
}
