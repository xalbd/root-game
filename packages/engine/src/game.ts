import { decks, getMap } from './content/index.ts';
import { seedRng, shuffled } from './core/rng.ts';
import type { Rules } from './core/runtime.ts';
import type { FactionId, GameState, RngState } from './core/types.ts';
import { battle } from './rules/battle.ts';
import { homeOf, toyTurn } from './rules/toyTurn.ts';

export const SCHEMA = 2;
export const RULES_VERSION = 'm0';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
/** Placeholder colours until the real factions arrive. */
export const TOY_FACTIONS: FactionId[] = ['orange', 'blue', 'green', 'grey'];

export const rules: Rules = { handlers: { turn: toyTurn, battle }, targetScore: 10 };

export function setUp(factions: FactionId[], seed: RngState): GameState {
  if (factions.length < MIN_PLAYERS || factions.length > MAX_PLAYERS) {
    throw new Error('this game is for 2 to 4 players');
  }
  const deckId = 'toy';
  const [deck, rng] = shuffled(seedRng(seed), decks[deckId]?.map((c) => c.id) ?? []);
  const state: GameState = {
    schema: SCHEMA,
    rulesVersion: RULES_VERSION,
    setup: { map: 'toy', deck: deckId, factions },
    seats: factions.map((faction) => ({ faction, score: 0, supply: 8 })),
    warriors: Object.fromEntries(getMap('toy').clearings.map((c) => [c.id, {}])),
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
    const mid = state.warriors.mid;
    if (mid) mid[seat] = 2;
  });
  return state;
}
