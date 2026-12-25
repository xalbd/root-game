import type { FactionModule, Game } from '../../core/module.ts';
import type { Location, Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { championAt, partiesOf } from '../../rules/queries.ts';
import { flight, flights } from './acclaim.ts';
import { after, battleHooks } from './battle.ts';
import { birdsong } from './birdsong.ts';
import { ACCLAIM, CAPTAIN_IDS, type Captain, SKUNKS } from './board.ts';
import { daylight, dayOf } from './daylight.ts';
import { charge, dash, serve, tinker } from './deeds.ts';
import { evening, release } from './evening.ts';
import { filched, thief } from './filch.ts';
import { ownMoves } from './moves.ts';
import { setup } from './setup.ts';
import {
  acclaimedPlaces,
  evolve,
  initial,
  type KnavesEvent,
  type Own,
  ownOf,
  type Prisoners,
  pointsFor,
  prisonerCount,
  prisonersOf,
  redact,
} from './state.ts';

export { ACCLAIM, CAPTAIN_IDS, CAPTAINS, type Captain, DEEDS, type Deed, isCaptain } from './board.ts';
export type { KnavesEvent } from './state.ts';
export type KnavesSummary = {
  captains: { captain: Captain; at: Location | null; isSpent: boolean }[];
  acting: Captain | null;
  /** Actions in their Daylight. */
  day: { left: number; of: number } | null;
  /** Whose warriors they hold, and how many. */
  prisoners: Prisoners[];
  /** What the next Evening scores as things are (Law 18.6.1). */
  points: { prisoners: number; acclaim: number };
};

function summary(g: Game, seat: Seat): KnavesSummary {
  const { captains, spent, acting } = ownOf(g, seat);
  return {
    captains: captains.map((captain) => ({
      captain,
      at: championAt(g, seat, captain),
      isSpent: spent.includes(captain),
    })),
    acting,
    day: dayOf(g, seat),
    prisoners: partiesOf(g).flatMap((who) => {
      const count = prisonersOf(g, seat, who);
      return count > 0 ? [{ seat: who, count }] : [];
    }),
    points: {
      prisoners: pointsFor(prisonerCount(g, seat)),
      acclaim: pointsFor(acclaimedPlaces(g, seat).length),
    },
  };
}

/** Law 18. */
export const knaves: FactionModule<Own, KnavesEvent> = {
  id: 'knaves',
  notWith: { vagabond: '18.2.1', 'vagabond-2': '18.2.1' },
  setupOrder: 'N',
  dealtBeside: { of: () => CAPTAIN_IDS, count: 4 }, // 19.8.2.4
  pieces: {
    warrior: { kind: 'warrior', count: SKUNKS },
    [ACCLAIM]: { kind: 'token', count: 8 },
    ...Object.fromEntries(CAPTAIN_IDS.map((id) => [id, { kind: 'warrior', count: 1 } as const])),
  },
  champions: { names: CAPTAIN_IDS, fallLast: true }, // 18.2.5
  roams: true, // 18.2.4
  keepsItems: true, // 18.2.2
  initial,
  setup: 'knaves.setup',
  phases: { birdsong: 'knaves.birdsong', daylight: 'knaves.daylight', evening: 'knaves.evening' },
  offers: { birdsong: 'start', daylight: 'none', evening: 'none' },
  frames: {
    'knaves.setup': setup,
    'knaves.birdsong': birdsong,
    'knaves.daylight': daylight,
    'knaves.evening': evening,
    'knaves.dash': dash,
    'knaves.charge': charge,
    'knaves.serve': serve,
    'knaves.tinker': tinker,
    'knaves.filched': filched,
    'knaves.thief': thief,
    'knaves.after': after,
    'knaves.flight': flight,
    'knaves.release': release,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, ACCLAIM), // 18.2.8
  evolve,
  redact,
  summary,
  hooks: {
    ownMoves,
    itemPoints: (g, { seat }, printed) => (ownOf(g, seat).isFilching ? 0 : printed),
    onRemoved: (g, { seat }, removal) => flights(g, seat, removal),
    ...battleHooks,
  },
};
