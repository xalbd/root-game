import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import {
  BUILDING_COUNT,
  BURROW,
  builtOf,
  drawCount,
  type Minister,
  RANKS,
  type Rank,
  recruitCount,
  TUNNEL,
  TUNNEL_COUNT,
  tunnelsOf,
} from './board.ts';
import { daylight, dayOf } from './daylight.ts';
import { failure, failures, mostSenior } from './failure.ts';
import { lordPoints } from './ministers.ts';
import { setup } from './setup.ts';
import { crownsLeft, type DuchyEvent, evolve, type Own, ownOf, REVEALED, redact } from './state.ts';
import { birdsong, evening } from './turn.ts';

export { ICONS, MINISTER_IDS, MINISTERS, type Minister, RANKS, type Rank, SWAY } from './board.ts';
export type { DuchyEvent } from './state.ts';
export type DuchySummary = {
  /** In the order they were swayed. */
  swayed: Minister[];
  /** Crowns still on the faction board, and those out of the game. */
  crowns: Record<Rank, { left: number; lost: number }>;
  built: { citadel: number; market: number; tunnel: number };
  /** Warriors placed each Birdsong, and cards drawn each Evening. */
  recruit: number;
  draw: number;
  /** What each lord would score now. */
  lords: { duchess: number; baron: number; earl: number };
  /** Who leaves if they lose a building now. More than one if the Duchy can choose. */
  atRisk: Minister[];
  /** Only in their Daylight: actions of the assembly, and ministers who have acted. */
  turn: { actionsLeft: number; worked: Minister[] } | null;
};

function summary(g: Game, seat: Seat): DuchySummary {
  const own = ownOf(g, seat);
  const crowns = (rank: Rank) => ({ left: crownsLeft(own, rank), lost: own.lost[rank] });
  return {
    swayed: [...own.swayed],
    crowns: { squire: crowns('squire'), noble: crowns('noble'), lord: crowns('lord') },
    built: {
      citadel: builtOf(g, seat, 'citadel'),
      market: builtOf(g, seat, 'market'),
      tunnel: tunnelsOf(g, seat).length,
    },
    recruit: recruitCount(g, seat),
    draw: drawCount(g, seat),
    lords: {
      duchess: lordPoints(g, seat, 'duchess'),
      baron: lordPoints(g, seat, 'baron'),
      earl: lordPoints(g, seat, 'earl'),
    },
    atRisk: mostSenior(own),
    turn: dayOf(g, seat),
  };
}

/** Law 12. */
export const duchy: FactionModule<Own, DuchyEvent> = {
  id: 'duchy',
  isMilitant: true,
  setupOrder: 'H',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 20 },
    [TUNNEL]: { kind: 'token', count: TUNNEL_COUNT },
    citadel: { kind: 'building', count: BUILDING_COUNT },
    market: { kind: 'building', count: BUILDING_COUNT },
  },
  ownClearing: { id: BURROW, name: 'the Burrow', nextTo: tunnelsOf },
  piles: { [REVEALED]: 'all' },
  initial: () => ({
    swayed: [],
    lost: Object.fromEntries(RANKS.map((rank) => [rank, 0])) as Record<Rank, number>,
  }),
  setup: 'duchy.setup',
  phases: { birdsong: 'duchy.birdsong', daylight: 'duchy.daylight', evening: 'duchy.evening' },
  offers: { daylight: 'none', evening: 'none' },
  frames: {
    'duchy.setup': setup,
    'duchy.birdsong': birdsong,
    'duchy.daylight': daylight,
    'duchy.evening': evening,
    'duchy.failure': failure,
  },
  crafters: (g, seat) => [...pieceCrafters(g, seat, 'citadel'), ...pieceCrafters(g, seat, 'market')], // 12.2.1
  evolve,
  redact,
  summary,
  hooks: { onRemoved: (_g, { seat }, removal) => failures(seat, removal) },
};
