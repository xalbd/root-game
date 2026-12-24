import type { FactionModule, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { isEnemy } from '../../rules/queries.ts';
import { muster } from '../muster.ts';
import { birdsong } from './birdsong.ts';
import { PER_PLOT, PLOT, PLOTS, type Plot, WARRIOR_COUNT } from './board.ts';
import { actionsLeft, daylight, drawCount, evening } from './daylight.ts';
import { expose, forOthers } from './exposure.ts';
import { bomb } from './flip.ts';
import { lossTriggers, lost } from './losses.ts';
import { costOf } from './plots.ts';
import { setup } from './setup.ts';
import {
  type CorvidEvent,
  evolve,
  faceDown,
  faceUp,
  imagined,
  type Own,
  ownOf,
  plotAt,
  plotsLeft,
  redact,
  reveals,
} from './state.ts';

export { PLOTS, type Plot } from './board.ts';
export type { CorvidEvent } from './state.ts';
export type CorvidSummary = {
  /** Which plot lies face up where, and where the face-down ones are. */
  up: Record<ClearingId, Plot>;
  down: ClearingId[];
  /** Points for the next plot they flip. */
  points: number;
  /** Warriors that the next plot takes this turn. */
  cost: number;
  /** Cards drawn each Evening. */
  draw: number;
  /** Only in their Daylight. */
  actionsLeft: number | null;
};
/** What only the Corvids know (Law 13.2.2.1). */
export type CorvidSecrets = { down: Record<ClearingId, Plot>; left: Record<Plot, number> };

const named = (g: Game, seat: Seat, places: ClearingId[]) =>
  Object.fromEntries(places.map((at) => [at, plotAt(g, seat, at)?.plot as Plot]));

/** Law 13. */
export const corvid: FactionModule<Own, CorvidEvent> = {
  id: 'corvid',
  setupOrder: 'I',
  pieces: {
    warrior: { kind: 'warrior', count: WARRIOR_COUNT },
    [PLOT]: { kind: 'token', count: PLOTS.length * PER_PLOT },
  },
  initial: () => ({ plots: {}, placed: { turn: 0, count: 0 } }),
  setup: 'corvid.setup',
  phases: { birdsong: 'corvid.birdsong', daylight: 'corvid.daylight', evening: 'corvid.evening' },
  offers: { birdsong: 'start', daylight: 'none', evening: 'none' },
  frames: {
    'corvid.setup': setup,
    'corvid.birdsong': birdsong,
    'corvid.daylight': daylight,
    'corvid.evening': evening,
    'corvid.muster': muster,
    'corvid.bomb': bomb,
    'corvid.lost': lost,
    'corvid.expose': expose,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, PLOT), // 13.2.1
  evolve,
  redact,
  reveals,
  faceOf(g, seat, name, at, isOwner) {
    const x = name === PLOT ? plotAt(g, seat, at) : undefined;
    return x && (x.isUp || isOwner) ? { name: x.plot, isHidden: !x.isUp } : null;
  },
  summary: (g, seat): CorvidSummary => ({
    up: named(g, seat, faceUp(g, seat)),
    down: faceDown(g, seat),
    points: faceUp(g, seat).length + 1,
    cost: costOf(g, seat),
    draw: drawCount(g, seat),
    actionsLeft: actionsLeft(g, seat),
  }),
  secrets: (g, seat): CorvidSecrets => ({
    down: named(g, seat, faceDown(g, seat)),
    left: plotsLeft(g, seat),
  }),
  imagined,
  hooks: {
    movesWithoutRule: () => true, // 13.2.3
    // 13.2.5
    extraHits: (g, { seat }, b) =>
      b.defender === seat && plotAt(g, seat, b.at)?.isUp === false
        ? { name: 'Embedded Agents', count: 1 }
        : null,
    forbidsPlacing: snare,
    forbidsLeaving: snare,
    onRemoved: (g, { seat }, removal) => lossTriggers(g, seat, removal),
    forOthers,
  },
};

/** Law 13.7.2. */
function snare(g: Game, { seat }: { seat: Seat }, who: Seat, at: ClearingId) {
  const x = ownOf(g, seat).plots[at];
  return x?.isUp && x.plot === 'snare' && isEnemy(g, seat, who)
    ? { name: 'A snare', lawRef: '13.7.2' }
    : null;
}
