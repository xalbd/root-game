import { getDeck, getMap } from './content/index.ts';
import { seedRng, shuffled } from './core/rng.ts';
import type { Rules } from './core/runtime.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { battle } from './rules/battle.ts';
import { homeOf, MEETING_PLACE, toyTurn } from './rules/toyTurn.ts';

export const SCHEMA = 2;
export const RULES_VERSION = 'm1-practice';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
/** Placeholder colours until the real factions arrive. */
export const TOY_FACTIONS: FactionId[] = ['orange', 'blue', 'green', 'grey'];

export const rules: Rules = { handlers: { turn: toyTurn, battle }, targetScore: 10 };

export function setUp(factions: FactionId[], seed: RngState): GameState {
  if (factions.length < MIN_PLAYERS || factions.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 4 players');
  }
  const setup = { map: 'autumn', deck: 'base', factions };
  const dominance = factions.length > 2; // Law 5.1.3: two players play without these cards
  const cards = getDeck(setup.deck).filter((c) => dominance || c.kind !== 'dominance');
  const [deck, rng] = shuffled(
    seedRng(seed),
    cards.map((c) => c.id),
  );
  const state: GameState = {
    schema: SCHEMA,
    rulesVersion: RULES_VERSION,
    setup,
    seats: factions.map((faction) => ({ faction, score: 0, supply: 8 })),
    warriors: Object.fromEntries(getMap(setup.map).clearings.map((c) => [c.id, {}])),
    deck,
    discard: [],
    hands: factions.map(() => deck.splice(-3)), // Law 5.1.3: three cards each
    rng,
    turn: { seat: 0, number: 1 },
    stack: [{ id: 0, kind: 'turn', step: 'start', data: null }],
    nextFrameId: 1,
    pending: [],
    winners: [],
  };
  factions.forEach((_, seat) => {
    state.warriors[homeOf(state, seat)] = { [seat]: 4 };
    state.warriors[MEETING_PLACE] = { ...state.warriors[MEETING_PLACE], [seat]: 2 };
  });
  return state;
}
