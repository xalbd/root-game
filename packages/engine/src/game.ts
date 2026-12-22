import type { Rules } from './core/module.ts';
import { createRules } from './core/registry.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { effects } from './effects/index.ts';
import { factions } from './factions/index.ts';
import { homeOf, MEETING_PLACE } from './factions/practice/index.ts';
import { sharedFrames } from './rules/index.ts';
import { newGame } from './rules/setup.ts';

export const SCHEMA = 3;
export const RULES_VERSION = 'm1';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** What the app plays by. */
export const rules: Rules = createRules(sharedFrames, factions, effects);

/** The practice game. */
export function setUp(chosen: FactionId[], seed: RngState): GameState {
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 4 players');
  }
  const setup = { map: 'autumn', deck: 'base', factions: chosen, targetScore: 10 };
  const state = newGame(rules, setup, seed, { schema: SCHEMA, rulesVersion: RULES_VERSION });
  state.seats.forEach(({ supply }, seat) => {
    supply.warrior = (supply.warrior ?? 0) - 6;
    for (const [at, count] of [[homeOf(seat), 4] as const, [MEETING_PLACE, 2] as const]) {
      const { warriors } = state.board[at] ?? {};
      if (warriors) warriors[seat] = count;
    }
  });
  return state;
}
