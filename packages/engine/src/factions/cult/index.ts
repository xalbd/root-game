import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { birdsong, nextOutcast } from './birdsong.ts';
import { drawCount, GARDEN_COUNT, gardenName, gardensOf, hasGarden, ritualPoints } from './board.ts';
import { costOf, crusade, replace } from './conspiracies.ts';
import { evening } from './evening.ts';
import { fear, lossTriggers, revenge } from './losses.ts';
import { daylight } from './rituals.ts';
import { setup } from './setup.ts';
import { type CultEvent, evolve, LOST_SOULS, type Own, ownOf, REVEALED, redact } from './state.ts';

export type { CultEvent } from './state.ts';
export type CultSummary = {
  /** Null before setup. */
  outcast: Suit | null;
  hated: boolean;
  /** What their next Birdsong makes of it, if the Lost Souls stay as they are (Law 10.4.1). */
  next: { outcast: Suit | null; hated: boolean };
  /** Gardens on the map, and what a ritual with a card of that suit scores now. */
  gardens: Record<Suit, { built: number; points: number }>;
  /** Acolytes that each conspiracy costs now. */
  costs: { crusade: number; convert: number; sanctify: number };
  /** Cards drawn each Evening. */
  draw: number;
};

function summary(g: Game, seat: Seat): CultSummary {
  const { outcast, hated } = ownOf(g, seat);
  const gardens = (suit: Suit) => ({
    built: gardensOf(g, seat, suit),
    points: ritualPoints(g, seat, suit),
  });
  return {
    outcast,
    hated,
    next: nextOutcast(g, seat),
    gardens: { fox: gardens('fox'), rabbit: gardens('rabbit'), mouse: gardens('mouse') },
    costs: {
      crusade: costOf(g, seat, 'crusade'),
      convert: costOf(g, seat, 'convert'),
      sanctify: costOf(g, seat, 'sanctify'),
    },
    draw: drawCount(g, seat),
  };
}

/** Law 10. */
export const cult: FactionModule<Own, CultEvent> = {
  id: 'cult',
  setupOrder: 'F',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 25 },
    [gardenName('fox')]: { kind: 'building', count: GARDEN_COUNT },
    [gardenName('rabbit')]: { kind: 'building', count: GARDEN_COUNT },
    [gardenName('mouse')]: { kind: 'building', count: GARDEN_COUNT },
  },
  piles: { [LOST_SOULS]: 'all', [REVEALED]: 'all' },
  takesDiscards: LOST_SOULS, // 10.2.6
  initial: () => ({ outcast: null, hated: false }),
  setup: 'cult.setup',
  phases: { birdsong: 'cult.birdsong', daylight: 'cult.daylight', evening: 'cult.evening' },
  offers: { birdsong: 'start', daylight: 'none', evening: 'none' },
  frames: {
    'cult.setup': setup,
    'cult.birdsong': birdsong,
    'cult.crusade': crusade,
    'cult.replace': replace,
    'cult.daylight': daylight,
    'cult.evening': evening,
    'cult.revenge': revenge,
    'cult.fear': fear,
  },
  // 10.2.1: by the suit printed on the garden, not that of its clearing.
  crafters(g, seat) {
    const { outcast } = ownOf(g, seat);
    return outcast ? pieceCrafters(g, seat, gardenName(outcast)) : [];
  },
  evolve,
  redact,
  summary,
  hooks: {
    keepsFallen: true,
    alwaysRules: (g, { seat }, at) => hasGarden(g, seat, at), // 10.2.4
    onRemoved: (g, { seat }, removal) => lossTriggers(g, seat, removal),
  },
};
