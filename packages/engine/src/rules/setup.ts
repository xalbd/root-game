import { itemSupply } from '../content/baseDeck.ts';
import { HIRELING_SPACES } from '../content/hirelings.ts';
import { getCard, getDeck, getMap } from '../content/index.ts';
import { dealTerrain, mapFor } from '../content/terrain.ts';
import type { Ctx, FrameHandler, Rules } from '../core/module.ts';
import { seedRng, shuffled } from '../core/rng.ts';
import { seatFor } from '../core/seats.ts';
import type {
  FactionId,
  GameState,
  HirelingId,
  Item,
  ItemPiece,
  LandmarkChoice,
  RngState,
} from '../core/types.ts';
import { dealHirelings } from './hirelings.ts';
import { factionOf } from './hooks.ts';
import { startOfGame } from './turn.ts';

/** Law 5.1.3. */
const STARTING_HAND = 3;
/** Law 19.7. */
const HAND_TO_CHOOSE_FROM = 5;

export interface Setup {
  map: string;
  deck: string;
  /** In turn order. */
  factions: FactionId[];
  targetScore: number;
  /** Law 19.5. */
  landmarks?: LandmarkChoice;
  /** Law 19.6. */
  hirelings?: HirelingId[];
  /** Law 19. */
  advanced?: GameState['setup']['advanced'];
  /** Rootbotics 3.3. */
  clockwork?: GameState['setup']['clockwork'];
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
  // 5.1.3: no dominance cards with two players. Bots don't count (Rootbotics 3.4).
  const people = modules.filter((m) => !m.automaton).length;
  const inPlay = cards.filter((id) => people > 2 || getCard(id).kind !== 'dominance');
  const [deck, afterDeck] = shuffled(seedRng(seed), inPlay);
  let rng = afterDeck;
  const terrain = dealTerrain(getMap(setup.map), factions.length, (list) => {
    const [mixed, next] = shuffled(rng, list);
    rng = next;
    return mixed;
  });
  const hirelings =
    setup.hirelings &&
    dealHirelings(rules, setup.hirelings, factions, (list) => {
      const [mixed, next] = shuffled(rng, list);
      rng = next;
      return mixed;
    });
  const more = [
    ...(hirelings ? [{ kind: 'hirelings.setup', step: 'next', data: 0 }] : []),
    ...(setup.landmarks
      ? [{ kind: 'landmarks', step: 'deal', data: { ...setup.landmarks, from: [...setup.landmarks.from] } }]
      : []),
  ];
  return {
    ...version,
    setup: { ...setup, factions: [...factions] },
    seats: modules.map(seatFor),
    ...(hirelings && {
      hirelings: hirelings.map((m) => ({ id: m.id, controller: null, left: 0, since: 0, state: seatFor(m) })),
      hiring: { markers: [...HIRELING_SPACES], earned: {} },
    }),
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
    hands: modules.map((m) =>
      m.automaton ? [] : deck.splice(setup.advanced ? -HAND_TO_CHOOSE_FROM : -STARTING_HAND),
    ),
    deck,
    discard: [],
    available: [],
    rng,
    turn: { seat: 0, number: 1, phase: 'birdsong', activated: [], used: [] },
    stack: [
      { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
      { id: 1, kind: setup.advanced ? 'setup.advanced' : 'setup', step: 'next', data: 0 },
      ...more.map((f, i) => ({ id: 2 + i, ...f })),
    ],
    nextFrameId: 2 + more.length,
    pending: [],
    winners: [],
  };
}
const itemPieces = (item: Item, count: number): ItemPiece[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${item}-${i + 1}`, item }));

const SWAPPED = 'swapped';
/**
 * Law 5.1.7: each faction sets up in the order of the letters on their boards. Two Vagabonds have the same one, and it
 * is random who of them is first (9.7.1).
 */
export const setup: FrameHandler = {
  enter(c, f) {
    const letters = setupOrder(c, false).map((seat) => factionOf(c, seat).setupOrder);
    const isTied = f.data === 0 && new Set(letters).size < letters.length;
    const step = isTied && c.random(2) === 1 ? SWAPPED : f.step;
    const order = setupOrder(c, step === SWAPPED);
    const seat = order[f.data as number];
    if (seat === undefined) {
      // Players have made choices, so mark where the first turn begins.
      if (order.length > 0) c.emit({ type: 'turnStarted', seat: c.s.turn.seat, number: c.s.turn.number });
      return c.pop();
    }
    c.goto(step, (f.data as number) + 1);
    c.push(factionOf(c, seat).setup ?? '', 'start', { seat });
  },
};
const setupOrder = (c: Ctx, isSwapped: boolean) =>
  (isSwapped ? [...c.s.seats.keys()].toReversed() : [...c.s.seats.keys()])
    .filter((seat) => factionOf(c, seat).setup)
    .sort((a, b) => factionOf(c, a).setupOrder.localeCompare(factionOf(c, b).setupOrder));
