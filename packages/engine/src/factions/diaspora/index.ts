import type { FactionEvent } from '../../core/events.ts';
import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { muster } from '../muster.ts';
import { birdsong } from './birdsong.ts';
import {
  crafters,
  drawCount,
  ENCLAVE,
  ENCLAVE_COUNT,
  enclavesLeft,
  MILITANT,
  militantOf,
  PEACEFUL,
  peacefulOf,
  pointsBySuit,
  suitsHere,
} from './board.ts';
import { daylight } from './daylight.ts';
import { evening } from './evening.ts';
import {
  addsDefenders,
  fears,
  fearsAfterBattle,
  fearsAfterRemoval,
  foretells,
  forOthers,
  negotiate,
} from './relations.ts';
import { setup } from './setup.ts';

export { ENCLAVE_COUNT } from './board.ts';
export type DiasporaSummary = {
  /** Enclaves that are not on the map. */
  left: number;
  peaceful: number;
  militant: number;
  /** Cards that the next Evening draws as things stand (Law 16.6.3). */
  draw: number;
  /** What a card of each suit would score (Law 16.6.2). */
  points: Record<Suit, number>;
};
const summary = (g: Game, seat: Seat): DiasporaSummary => ({
  left: enclavesLeft(g, seat),
  peaceful: peacefulOf(g, seat).length,
  militant: militantOf(g, seat).length,
  draw: drawCount(g, seat),
  points: pointsBySuit(g, seat),
});

const noEvents = (): never => {
  throw new Error('the Diaspora has no events of its own');
};

/** Law 16. */
export const diaspora: FactionModule<Record<string, never>, FactionEvent> = {
  id: 'diaspora',
  isMilitant: true,
  setupOrder: 'L',
  pieces: {
    warrior: { kind: 'warrior', count: 20 },
    [PEACEFUL]: { kind: 'token', count: ENCLAVE_COUNT, craftsAs: ENCLAVE },
    [MILITANT]: { kind: 'token', count: ENCLAVE_COUNT, craftsAs: ENCLAVE },
  },
  initial: () => ({}),
  setup: 'diaspora.setup',
  phases: { birdsong: 'diaspora.birdsong', daylight: 'diaspora.daylight', evening: 'diaspora.evening' },
  offers: { birdsong: 'none', daylight: 'none', evening: 'none' },
  frames: {
    'diaspora.setup': setup,
    'diaspora.birdsong': birdsong,
    'diaspora.daylight': daylight,
    'diaspora.evening': evening,
    'diaspora.muster': muster,
    'diaspora.fears': fears,
    'diaspora.negotiate': negotiate,
  },
  crafters,
  evolve: noEvents,
  redact: noEvents,
  summary,
  hooks: {
    suitsHere,
    addsDefenders,
    makesRiversPaths: (_g, { seat }, who) => who === seat,
    swims: true, // 16.2.4
    onBattleEnd: (g, { seat }, b) => fearsAfterBattle(g, seat, b),
    onRemoved: (g, { seat }, removal) => fearsAfterRemoval(g, seat, removal),
    foretells,
    forOthers,
  },
};
