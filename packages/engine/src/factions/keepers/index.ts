import type { FactionModule, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { warriorsAt } from '../../rules/queries.ts';
import { birdsong } from './birdsong.ts';
import { RELICS, type Relic, relicName, type Slot, VALUES, WAY_NAMES } from './board.ts';
import { daylight, slotNow } from './daylight.ts';
import { evening } from './evening.ts';
import { carry, delve, ownMoves, recover, trophy, trophyPoints, trophyTriggers } from './relics.ts';
import { setup } from './setup.ts';
import {
  cardsIn,
  drawCount,
  evolve,
  initial,
  type KeepersEvent,
  type Own,
  ownOf,
  redact,
  relicsAt,
  reveals,
  valuesLeft,
} from './state.ts';

export {
  RELICS,
  RETINUE,
  RETINUE_LIMIT,
  type Relic,
  relicOf,
  type Slot,
  WAYSTATIONS,
  wayType,
} from './board.ts';
export type { KeepersEvent } from './state.ts';
export type KeepersSummary = {
  /** Faithful Retainers in each column. The cards there are in the piles of the same names. */
  retainers: Record<Slot, number>;
  /** Values on the faction board, from left to right. */
  recovered: Record<Relic, number[]>;
  /** What the relics that nobody has turned over yet can be worth. */
  hidden: Record<Relic, number[]>;
  /** Cards drawn each Evening. */
  draw: number;
  /** In their Daylight: the column that acts, and what has acted in it. */
  day: { slot: Slot; cards: CardId[]; retainers: number } | null;
};

function summary(g: Game, seat: Seat): KeepersSummary {
  const own = ownOf(g, seat);
  const { retainers, recovered, acted } = own;
  const slot = slotNow(g, seat);
  const isNow = acted.turn === g.s.turn.number && acted.slot === slot;
  return {
    retainers: { ...retainers },
    recovered: {
      figure: [...recovered.figure],
      tablet: [...recovered.tablet],
      jewelry: [...recovered.jewelry],
    },
    hidden: {
      figure: valuesLeft(own, 'figure'),
      tablet: valuesLeft(own, 'tablet'),
      jewelry: valuesLeft(own, 'jewelry'),
    },
    draw: drawCount(g, seat),
    day: slot && {
      slot,
      // A card that was discarded may be anywhere by now.
      cards: isNow ? acted.cards.filter((card) => cardsIn(g, seat, slot).includes(card)) : [],
      retainers: isNow ? acted.retainers : 0,
    },
  };
}

/** Law 15.2.4. */
const isDevout = (g: Game, seat: Seat, at: ClearingId): boolean =>
  relicsAt(g, seat, at).length > 0 && warriorsAt(g, at, seat) > 0;

const tokens = Object.fromEntries(
  RELICS.flatMap((relic) => [
    [relic, { kind: 'token', count: VALUES.length } as const],
    ...[...new Set(VALUES)].map(
      (value) =>
        [
          relicName(relic, value),
          { kind: 'token', count: VALUES.filter((x) => x === value).length } as const,
        ] as const,
    ),
  ]),
);

/** Law 15. */
export const keepers: FactionModule<Own, KeepersEvent> = {
  id: 'keepers',
  isMilitant: true,
  setupOrder: 'K',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 15 },
    ...Object.fromEntries(WAY_NAMES.map((name) => [name, { kind: 'building', count: 1 } as const])),
    ...tokens,
  },
  piles: { move: 'all', delve: 'all', recover: 'all' },
  initial,
  setup: 'keepers.setup',
  phases: { birdsong: 'keepers.birdsong', daylight: 'keepers.daylight', evening: 'keepers.evening' },
  offers: { birdsong: 'start', daylight: 'none', evening: 'none' },
  frames: {
    'keepers.setup': setup,
    'keepers.birdsong': birdsong,
    'keepers.daylight': daylight,
    'keepers.evening': evening,
    'keepers.carry': carry,
    'keepers.delve': delve,
    'keepers.recover': recover,
    'keepers.trophy': trophy,
  },
  crafters: (g, seat) => WAY_NAMES.flatMap((name) => pieceCrafters(g, seat, name)), // 15.2.3
  evolve,
  redact,
  reveals,
  summary,
  hooks: {
    ownMoves,
    ignoresFirstHit: (g, { seat }, b) => (isDevout(g, seat, b.at) ? 'Devout Knights' : undefined),
    pointsForRemover: (g, { seat }, by, removal) => trophyPoints(g, seat, by, removal),
    onRemoved: (g, { seat }, removal) => trophyTriggers(g, seat, removal),
  },
};
