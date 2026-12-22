import type { Rules } from './core/module.ts';
import { createRules } from './core/registry.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { effects } from './effects/index.ts';
import { factions, TOY_FACTIONS } from './factions/index.ts';
import { arrangePractice } from './factions/practice/index.ts';
import { sharedFrames } from './rules/index.ts';
import { newGame } from './rules/setup.ts';

export const SCHEMA = 3;
export const RULES_VERSION = 'm2';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** What the app plays by. */
export const rules: Rules = createRules(sharedFrames, factions, effects);

/** Law 5.1. `chosen` is in turn order. */
export function setUp(chosen: FactionId[], seed: RngState): GameState {
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 4 players');
  }
  if (new Set(chosen).size < chosen.length) throw new Error('two players have the same faction');
  const setup = { map: 'autumn', deck: 'base', factions: chosen, targetScore: 30 };
  const state = newGame(rules, setup, seed, { schema: SCHEMA, rulesVersion: RULES_VERSION });
  arrangePractice(state, TOY_FACTIONS);
  return state;
}
