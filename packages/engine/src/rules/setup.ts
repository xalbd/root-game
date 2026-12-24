import { itemSupply } from '../content/baseDeck.ts';
import { getCard, getDeck, getMap } from '../content/index.ts';
import { dealTerrain, mapFor } from '../content/terrain.ts';
import type { Ctx, FrameHandler, Rules } from '../core/module.ts';
import { seedRng, shuffled } from '../core/rng.ts';
import type { FactionId, GameState, Item, ItemPiece, LandmarkChoice, RngState } from '../core/types.ts';
import { factionOf } from './hooks.ts';
import { startOfGame } from './turn.ts';

/** Law 5.1.3. */
const STARTING_HAND = 3;

export interface Setup {
  map: string;
  deck: string;
  /** In turn order. */
  factions: FactionId[];
  targetScore: number;
  /** Law 19.5. */
  landmarks?: LandmarkChoice;
}

/** Law 5.1, up to the point where players start to choose. Runs to the first decision with `begin`. */
export function newGame(
  rules: Rules,
  setup: Setup,
  seed: RngState,
  version: { schema: number; rulesVersion: string },
): GameState {
  const { factions } = setup;
  const modules = factions.map((id) => {
    const module = rules.factions[id];
    if (!module) throw new Error(`unknown faction ${id}`);
    return module;
  });
  const cards = getDeck(setup.deck).map((c) => c.id);
  // 5.1.3: no dominance cards with two players.
  const inPlay = cards.filter((id) => factions.length > 2 || getCard(id).kind !== 'dominance');
  const [deck, afterDeck] = shuffled(seedRng(seed), inPlay);
  let rng = afterDeck;
  const terrain = dealTerrain(getMap(setup.map), (list) => {
    const [mixed, next] = shuffled(rng, list);
    rng = next;
    return mixed;
  });
  return {
    ...version,
    setup: { ...setup, factions: [...factions] },
    seats: modules.map((m) => ({
      faction: m.id,
      score: 0,
      victory: { type: 'points' },
      home: null,
      supply: Object.fromEntries(
        Object.entries(m.pieces).flatMap(([name, { kind, count }]) =>
          kind === 'pawn' ? [] : [[name, count]],
        ),
      ),
      ...(m.champions && { champions: {} }),
      boxed: 0,
      ...(m.boxes && { boxes: Object.fromEntries(m.boxes.map((name) => [name, {}])) }),
      items: [],
      play: [],
      piles: Object.fromEntries(Object.keys(m.piles ?? {}).map((name) => [name, []])),
      own: m.initial(),
    })),
    board: Object.fromEntries([
      ...mapFor(setup.map, terrain).clearings.map((c) => [
        c.id,
        { warriors: {}, buildings: [], tokens: [], ruin: c.ruin ? { items: [] } : null },
      ]),
      ...modules.flatMap(({ ownClearing: own }) =>
        own ? [[own.id, { warriors: {}, buildings: [], tokens: [], ruin: null }]] : [],
      ),
    ]),
    ...(terrain && { terrain }),
    pawns: {},
    items: Object.entries(itemSupply).flatMap(([item, count]) => itemPieces(item as Item, count)),
    hands: factions.map(() => deck.splice(-STARTING_HAND)),
    deck,
    discard: [],
    available: [],
    rng,
    turn: { seat: 0, number: 1, phase: 'birdsong', activated: [], used: [] },
    stack: [
      { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
      { id: 1, kind: 'setup', step: 'next', data: 0 },
      ...(setup.landmarks
        ? [
            {
              id: 2,
              kind: 'landmarks',
              step: 'deal',
              data: { ...setup.landmarks, from: [...setup.landmarks.from] },
            },
          ]
        : []),
    ],
    nextFrameId: setup.landmarks ? 3 : 2,
    pending: [],
    winners: [],
  };
}
const itemPieces = (item: Item, count: number): ItemPiece[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${item}-${i + 1}`, item }));

/** Law 5.1.7: each faction sets up in the order of the letters on their boards. */
export const setup: FrameHandler = {
  enter(c, f) {
    const order = setupOrder(c);
    const seat = order[f.data as number];
    if (seat === undefined) {
      // Players have made choices, so mark where the first turn begins.
      if (order.length > 0) c.emit({ type: 'turnStarted', seat: c.s.turn.seat, number: c.s.turn.number });
      return c.pop();
    }
    c.goto('next', (f.data as number) + 1);
    c.push(factionOf(c, seat).setup ?? '', 'start', { seat });
  },
};
const setupOrder = (c: Ctx) =>
  [...c.s.seats.keys()]
    .filter((seat) => factionOf(c, seat).setup)
    .sort((a, b) => factionOf(c, a).setupOrder.localeCompare(factionOf(c, b).setupOrder));
