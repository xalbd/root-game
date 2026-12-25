import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { inSupply } from '../../rules/queries.ts';
import {
  craftSpaces,
  emptySpaces,
  POSTS_PER_SUIT,
  postName,
  postsOf,
  SERVICES,
  type Service,
  SUITS,
} from './board.ts';
import { daylight } from './daylight.ts';
import { disruption, disruptions } from './disruption.ts';
import { BOXES, fundsOf } from './funds.ts';
import { opensShop, servicesFor, shop } from './services.ts';
import { setup } from './setup.ts';
import { evolve, hirerOf, type Own, ownOf, type RiverfolkEvent, redact } from './state.ts';
import { birdsong, evening } from './turn.ts';

export { COSTS, POST_POINTS, SERVICE_NAMES, SERVICES, type Service } from './board.ts';
export type { RiverfolkEvent } from './state.ts';
export type RiverfolkSummary = {
  /** Null before setup. */
  costs: Record<Service, number | null>;
  /** Who has a service that lasts until the end of this turn. */
  hired: { by: Seat; services: Service[] } | null;
  /** Empty spaces on each Trade Posts track, and trade posts out of the game (Law 11.2.5.1). */
  posts: Record<Suit, { empty: number; gone: number }>;
  /** Services that each other seat can buy in a turn as things stand (Law 11.2.6.2). */
  perTurn: Record<Seat, number>;
};

function summary(g: Game, seat: Seat): RiverfolkSummary {
  const { costs } = ownOf(g, seat);
  const lasting = SERVICES.filter((service) => service !== 'card' && hirerOf(g, seat, service) !== null);
  const by = lasting[0] ? hirerOf(g, seat, lasting[0]) : null;
  const posts = (suit: Suit) => {
    const onMap = postsOf(g, seat).filter((at) =>
      g.s.board[at]?.tokens.some((t) => t.seat === seat && t.name === postName(suit)),
    ).length;
    return {
      empty: emptySpaces(g, seat, suit),
      gone: POSTS_PER_SUIT - inSupply(g, seat, postName(suit)) - onMap,
    };
  };
  return {
    costs: { card: costs.card, boats: costs.boats, mercenaries: costs.mercenaries },
    hired: by === null ? null : { by, services: lasting },
    posts: { fox: posts('fox'), rabbit: posts('rabbit'), mouse: posts('mouse') },
    perTurn: Object.fromEntries(
      [...g.s.seats.keys()].filter((x) => x !== seat).map((x) => [x, servicesFor(g, seat, x)]),
    ),
  };
}

/** Law 11. */
export const riverfolk: FactionModule<Own, RiverfolkEvent> = {
  id: 'riverfolk',
  setupOrder: 'G',
  pieces: {
    warrior: { kind: 'warrior', count: 15 },
    ...Object.fromEntries(
      SUITS.map((suit) => [postName(suit), { kind: 'token', count: POSTS_PER_SUIT, leavesForGood: true }]),
    ),
  },
  boxes: BOXES,
  openHand: true, // 11.2.3
  initial: () => ({ costs: { card: null, boats: null, mercenaries: null }, hired: null }),
  setup: 'riverfolk.setup',
  phases: { birdsong: 'riverfolk.birdsong', daylight: 'riverfolk.daylight', evening: 'riverfolk.evening' },
  offers: { daylight: 'none', evening: 'start' },
  frames: {
    'riverfolk.setup': setup,
    'riverfolk.birdsong': birdsong,
    'riverfolk.daylight': daylight,
    'riverfolk.evening': evening,
    'riverfolk.shop': shop,
    'riverfolk.disruption': disruption,
  },
  crafters: craftSpaces, // 11.2.1
  craftLimit: fundsOf,
  evolve,
  redact,
  summary,
  hooks: {
    swims: true,
    makesRiversPaths: (g, { seat }, who) => who === seat || hirerOf(g, seat, 'boats') === who,
    // 11.2.7.3: not in Birdsong.
    fightsFor: (g, { seat }, who) => g.s.turn.phase !== 'birdsong' && hirerOf(g, seat, 'mercenaries') === who,
    onTurnStart: (g, { seat }, who) => (isAutomaton(g, who) ? [] : opensShop(g, seat, who)),
    onRemoved: (_g, { seat }, removal) => disruptions(seat, removal),
  },
};
