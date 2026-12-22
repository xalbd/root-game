import type { FactionModule, FrameHandler, Game } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { drawInto } from '../../rules/cards.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { baseLoss, baseLossTriggers } from './baseLoss.ts';
import { birdsong } from './birdsong.ts';
import { baseOf, drawCount, nextSympathy, placedOf, SYMPATHY_COUNT } from './board.ts';
import { daylight } from './daylight.ts';
import { evening, operationsLeft, organize } from './evening.ts';
import { outrage, outrageAtMove, outrageAtRemoval } from './outrage.ts';
import { revolt } from './revolt.ts';
import { SUPPORTERS, stackOf } from './supporters.ts';

export type AllianceSummary = {
  /** Next sympathy token: null when all are placed. */
  sympathy: { placed: number; cost: number | null; points: number | null };
  bases: Record<Suit, boolean>; // true: on the map
  /** Cards drawn each Evening. */
  draw: number;
  /** Military operations left, during their Evening only. */
  operationsLeft: number | null;
};

function summary(g: Game, seat: Seat): AllianceSummary {
  const next = nextSympathy(g, seat);
  const placed = (suit: Suit) => baseOf(g, seat, suit) !== undefined;
  return {
    sympathy: { placed: placedOf(g, seat), cost: next?.cost ?? null, points: next?.points ?? null },
    bases: { fox: placed('fox'), rabbit: placed('rabbit'), mouse: placed('mouse') },
    draw: drawCount(g, seat),
    operationsLeft: operationsLeft(g, seat),
  };
}

/** Law 8.3.4. The other steps place nothing on the map. */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    for (let i = 0; i < 3; i++) drawInto(c, stackOf(seat));
  },
};

/** Law 8. */
export const alliance: FactionModule = {
  id: 'alliance',
  setupOrder: 'C',
  pieces: {
    warrior: { kind: 'warrior', count: 10 },
    sympathy: { kind: 'token', count: SYMPATHY_COUNT },
    'base-fox': { kind: 'building', count: 1 },
    'base-rabbit': { kind: 'building', count: 1 },
    'base-mouse': { kind: 'building', count: 1 },
  },
  piles: { [SUPPORTERS]: 'owner' },
  initial: () => null,
  setup: 'alliance.setup',
  phases: { birdsong: 'alliance.birdsong', daylight: 'alliance.daylight', evening: 'alliance.evening' },
  // Evening begins without a menu if there are no officers, and nothing can be used after its last step (1.4.3).
  offers: { birdsong: 'none', daylight: 'none', evening: 'start' },
  frames: {
    'alliance.setup': setup,
    'alliance.birdsong': birdsong,
    'alliance.revolt': revolt,
    'alliance.daylight': daylight,
    'alliance.evening': evening,
    'alliance.organize': organize,
    'alliance.outrage': outrage,
    'alliance.baseLoss': baseLoss,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'sympathy'),
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  redact(e) {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary,
  hooks: {
    takesHighRoll: () => true, // 8.2.2
    onRemoved: (g, { seat }, removal) => [
      ...baseLossTriggers(g, seat, removal),
      ...outrageAtRemoval(g, seat, removal),
    ],
    onMoved: (g, { seat }, movement) => outrageAtMove(g, seat, movement),
  },
};
