import type { FactionModule, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { birdsong } from './birdsong.ts';
import { BUILDING_COUNT, type Building, builtOf, drawCount, keepOf, nextBuilding } from './board.ts';
import { build } from './build.ts';
import { daylight, turnSummary } from './daylight.ts';
import { hospitals, hospitalTriggers } from './hospitals.ts';
import { march } from './march.ts';
import { prospects } from './prospects.ts';
import { setup } from './setup.ts';

export type MarquiseSummary = {
  /** Next building of each type: null when all are built. */
  tracks: Record<
    'sawmill' | 'workshop' | 'recruiter',
    { built: number; cost: number | null; points: number | null }
  >;
  /** Where the keep is, or null before it is placed and once it is gone. */
  keep: ClearingId | null;
  /** Cards drawn each Evening. */
  draw: number;
  /** During their Daylight only. */
  turn: { actionsLeft: number; recruited: boolean } | null;
};

function summary(g: Game, seat: Seat): MarquiseSummary {
  const track = (name: Building) => {
    const next = nextBuilding(g, seat, name);
    return { built: builtOf(g, seat, name), cost: next?.cost ?? null, points: next?.points ?? null };
  };
  return {
    tracks: { sawmill: track('sawmill'), workshop: track('workshop'), recruiter: track('recruiter') },
    keep: keepOf(g, seat) ?? null,
    draw: drawCount(g, seat),
    turn: turnSummary(g, seat),
  };
}

/** Law 6. */
export const marquise: FactionModule = {
  id: 'marquise',
  isMilitant: true,
  setupOrder: 'A',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 25 },
    wood: { kind: 'token', count: 8 },
    keep: { kind: 'token', count: 1 },
    sawmill: { kind: 'building', count: BUILDING_COUNT },
    workshop: { kind: 'building', count: BUILDING_COUNT },
    recruiter: { kind: 'building', count: BUILDING_COUNT },
  },
  initial: () => null,
  setup: 'marquise.setup',
  phases: { birdsong: 'marquise.birdsong', daylight: 'marquise.daylight', evening: 'marquise.evening' },
  offers: { daylight: 'none' },
  frames: {
    'marquise.setup': setup,
    'marquise.birdsong': birdsong,
    'marquise.daylight': daylight,
    'marquise.march': march,
    'marquise.build': build,
    'marquise.hospitals': hospitals,
    'marquise.evening': {
      enter(c) {
        const { seat } = c.s.turn;
        c.pop();
        drawAndDiscard(c, seat, drawCount(c, seat), '6.6');
      },
    },
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'workshop'),
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  redact(e) {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary,
  prospects,
  habits: { build: 3, recruit: 2 },
  hooks: {
    forbidsPlacing: (g, { seat }, _who, at) =>
      keepOf(g, seat) === at ? { name: "The Marquise's keep", lawRef: '6.2.2' } : null,
    onRemoved: (g, { seat }, removal) => hospitalTriggers(g, seat, removal),
  },
};
