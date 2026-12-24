import { HIRELINGS } from './content/hirelings.ts';
import type { Rules } from './core/module.ts';
import { createRules } from './core/registry.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { effects } from './effects/index.ts';
import { factions, TOY_FACTIONS } from './factions/index.ts';
import { arrangePractice } from './factions/practice/index.ts';
import { hirelings } from './hirelings/index.ts';
import { landmarks } from './landmarks/index.ts';
import { hirelingsFor } from './rules/hirelings.ts';
import { sharedFrames } from './rules/index.ts';
import { newGame } from './rules/setup.ts';

export const SCHEMA = 3;
export const RULES_VERSION = 'm2';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

/** What the app plays by. */
export const rules: Rules = createRules(sharedFrames, factions, effects, landmarks, hirelings);

/** Hireling cards that can be dealt, some of them only without certain factions (Law 19.6.5). */
export const OFFERED_HIRELINGS = HIRELINGS.filter(({ id }) => hirelingsFor(rules, []).includes(id));

/** Two of these that can't play together, or null (Law 18.2.1). */
export function clashIn(chosen: FactionId[]): { factions: [FactionId, FactionId]; law: string } | null {
  for (const id of chosen) {
    for (const [other, law] of Object.entries(rules.factions[id]?.notWith ?? {}))
      if (chosen.includes(other)) return { factions: [id, other], law };
  }
  return null;
}

/** With more of these, there aren't enough corners (Law 5). */
export const MAX_IN_CORNERS = 4;
/** The factions that start in corners, if they are too many. */
export function crowdIn(chosen: FactionId[]): FactionId[] | null {
  const inCorners = chosen.filter((id) => rules.factions[id]?.startsInCorner);
  return inCorners.length > MAX_IN_CORNERS ? inCorners : null;
}

/** Which map, deck, landmarks and hirelings are on the table (Law 19.1, 19.2, 19.5, 19.6). */
export type Table = Pick<GameState['setup'], 'map' | 'deck' | 'landmarks' | 'hirelings'>;
export const STANDARD: Table = { map: 'autumn', deck: 'base' };

/** Law 5.1. `chosen` is in turn order. */
export function setUp(chosen: FactionId[], seed: RngState, table: Table = STANDARD): GameState {
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 6 players');
  }
  if (new Set(chosen).size < chosen.length) throw new Error('two players have the same faction');
  const clash = clashIn(chosen);
  if (clash) throw new Error(`${clash.factions.join(' and ')} can't play together (Law ${clash.law})`);
  if (crowdIn(chosen)) throw new Error('too many factions start in corners (Law 5)');
  const setup = { ...table, factions: chosen, targetScore: 30 };
  const state = newGame(rules, setup, seed, { schema: SCHEMA, rulesVersion: RULES_VERSION });
  arrangePractice(state, TOY_FACTIONS);
  return state;
}
