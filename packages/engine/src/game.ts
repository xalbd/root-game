import { type Boxes, isInBoxes } from './content/expansions.ts';
import { HIRELING_COUNT, HIRELINGS } from './content/hirelings.ts';
import type { Rules } from './core/module.ts';
import { createRules } from './core/registry.ts';
import { UNDRAFTED } from './core/seats.ts';
import type { FactionId, GameState, HirelingId, RngState } from './core/types.ts';
import { effects } from './effects/index.ts';
import { factions, OFFERED_FACTIONS, TOY_FACTIONS } from './factions/index.ts';
import { arrangePractice } from './factions/practice/index.ts';
import { hirelings } from './hirelings/index.ts';
import { landmarks } from './landmarks/index.ts';
import { draftable } from './rules/advancedSetup.ts';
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

/** Whether a faction is in the base game or one of these expansions. A Clockwork bot is where the faction is that it stands for. */
export const isFactionIn = (boxes: Boxes, id: FactionId): boolean =>
  isInBoxes(boxes, 'factions', rules.factions[id]?.automaton?.standsFor ?? id);
/** All of them that can be in one game: the one that clashes with an earlier one is the last (Law 18.2.1). */
export function draftFrom(boxes: Boxes): FactionId[] {
  const offered = OFFERED_FACTIONS.filter((id) => isFactionIn(boxes, id));
  return offered.filter((_, i) => !clashIn(offered.slice(0, i + 1)));
}

/** With more of these, there aren't enough corners (Law 5). */
export const MAX_IN_CORNERS = 4;
/** The factions that start in corners, if they are too many. */
export function crowdIn(chosen: FactionId[]): FactionId[] | null {
  const inCorners = chosen.filter((id) => rules.factions[id]?.startsInCorner);
  return inCorners.length > MAX_IN_CORNERS ? inCorners : null;
}

/** Which map, deck, landmarks and hirelings are on the table (Law 19.1, 19.2, 19.5, 19.6), and how it is set up. */
export type Table = Pick<
  GameState['setup'],
  'map' | 'deck' | 'landmarks' | 'hirelings' | 'advanced' | 'clockwork' | 'boxes'
>;
export const STANDARD: Table = { map: 'autumn', deck: 'base' };

/** What keeps this many players from drafting these factions, or null (Law 19.8.1, 19.8.2). */
export function whyNoDraft(from: FactionId[], players: number, hirelings: HirelingId[] = []) {
  if (clashIn(from)) return 'clash';
  const { militants, insurgents } = draftable(rules, from, players);
  // Whichever hirelings are dealt, enough must be left (19.6.5).
  const leftOf = (list: FactionId[]) =>
    HIRELINGS.filter((x) => hirelings.includes(x.id))
      .map((x) => x.factions.filter((id) => list.includes(id)).length)
      .toSorted((a, b) => b - a)
      .slice(0, HIRELING_COUNT)
      .reduce((n, gone) => n - gone, list.length);
  if (leftOf([...militants, ...insurgents]) <= players) return 'too-few';
  return leftOf(militants) < 1 ? 'no-militants' : null;
}

/** The Law of Rootbotics doesn't say how bots would hire anybody or be drafted. Our ruling: neither goes with them. */
export const isBotTable = (chosen: FactionId[]): boolean =>
  chosen.some((id) => rules.factions[id]?.automaton);

/** Law 5.1. `chosen` is in turn order. */
export function setUp(chosen: FactionId[], seed: RngState, table: Table = STANDARD): GameState {
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 6 players');
  }
  const { from = null } = table.advanced ?? {};
  if (from) {
    if (chosen.some((id) => id !== UNDRAFTED)) throw new Error('factions are drafted, not chosen');
    if (whyNoDraft(from, chosen.length, table.hirelings))
      throw new Error('these factions can not be drafted');
  } else if (new Set(chosen).size < chosen.length) throw new Error('two players have the same faction');
  if (
    !isInBoxes(table.boxes, 'maps', table.map) ||
    [...chosen, ...(from ?? [])].some((id) => !isFactionIn(table.boxes, id))
  )
    throw new Error('not in the boxes of this game');
  const clash = clashIn(chosen);
  if (clash) throw new Error(`${clash.factions.join(' and ')} can't play together (Law ${clash.law})`);
  if (!table.advanced && crowdIn(chosen)) throw new Error('too many factions start in corners (Law 5)');
  if (isBotTable(chosen) && (table.hirelings || table.advanced))
    throw new Error('Clockwork bots play without hirelings and without the advanced setup');
  const setup = { ...table, factions: chosen, targetScore: 30 };
  const state = newGame(rules, setup, seed, { schema: SCHEMA, rulesVersion: RULES_VERSION });
  arrangePractice(state, TOY_FACTIONS);
  return state;
}
