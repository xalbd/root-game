import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { assemble, birdsong } from './birdsong.ts';
import {
  ASSEMBLY_COUNT,
  assembliesLeft,
  CLOSED,
  cardsShowing,
  GOVERNING,
  governingOf,
  LOYALISTS,
  loyalistsOf,
  pointsAhead,
} from './board.ts';
import { empowered } from './convene.ts';
import { daylight, evening } from './evening.ts';
import { forbidsChanges, forOthers, joinsBattle, opensPleas, plea } from './governors.ts';
import { entreated, loss, lossesOf } from './loyalists.ts';
import { setup } from './setup.ts';
import { type CouncilEvent, evolve, type Own, REVEALED, redact } from './state.ts';

export { ASSEMBLY_COUNT, CARD_SPACES, LOYALIST_LIMIT } from './board.ts';
export type { CouncilEvent } from './state.ts';
export type CouncilSummary = {
  /** Assemblies that are still on the track. */
  left: number;
  /** Assemblies on the map that govern. */
  governing: number;
  loyalists: number;
  /** Cards that Inspire draws now (Law 17.6.2). */
  draw: number;
  /** What the next Evening scores as things stand (Law 17.6.4). */
  points: number;
};

const summary = (g: Game, seat: Seat): CouncilSummary => ({
  left: assembliesLeft(g, seat),
  governing: governingOf(g, seat).length,
  loyalists: loyalistsOf(g, seat),
  draw: cardsShowing(g, seat),
  points: pointsAhead(g, seat),
});

/** Law 17. */
export const council: FactionModule<Own, CouncilEvent> = {
  id: 'council',
  setupOrder: 'M',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 20 },
    [CLOSED]: { kind: 'token', count: ASSEMBLY_COUNT },
    [GOVERNING]: { kind: 'token', count: ASSEMBLY_COUNT },
  },
  boxes: [LOYALISTS],
  piles: { [REVEALED]: 'all' },
  initial: () => ({}),
  setup: 'council.setup',
  phases: { birdsong: 'council.birdsong', daylight: 'council.daylight', evening: 'council.evening' },
  offers: { birdsong: 'start', daylight: 'none', evening: 'none' },
  frames: {
    'council.setup': setup,
    'council.birdsong': birdsong,
    'council.assemble': assemble,
    'council.daylight': daylight,
    'council.evening': evening,
    'council.empowered': empowered,
    'council.entreated': entreated,
    'council.plea': plea,
    'council.loss': loss,
  },
  // 17.2.6
  crafters: (g, seat) => [...pieceCrafters(g, seat, CLOSED), ...pieceCrafters(g, seat, GOVERNING)],
  evolve,
  redact,
  reveals: (e) => e.type === 'empowered',
  summary,
  hooks: {
    forbidsChanges,
    joinsBattle,
    forOthers,
    onTurnStart: (g, { seat }, who) => (isAutomaton(g, who) ? [] : opensPleas(g, seat, who)),
    onRemoved: (g, { seat }, removal) => lossesOf(g, seat, removal),
  },
};
