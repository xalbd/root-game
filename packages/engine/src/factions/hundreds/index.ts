import type { Option } from '../../core/decisions.ts';
import type { FactionModule, Game } from '../../core/module.ts';
import type { ClearingId, Item, Seat } from '../../core/types.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { isEnemy } from '../../rules/queries.ts';
import { muster } from '../muster.ts';
import { battleHooks, loot } from './battle.ts';
import { birdsong } from './birdsong.ts';
import { MOB, type Mood, oppressionPoints, STRONGHOLD, type Track, WARLORD } from './board.ts';
import { daylight, dayOf } from './daylight.ts';
import { drawCount, evening, oppressed } from './evening.ts';
import { contempt, gain, overflow, trade } from './hoard.ts';
import { jubilant, spread } from './mobs.ts';
import { setup } from './setup.ts';
import {
  evolve,
  type HundredsEvent,
  hasMob,
  hoardOf,
  type Own,
  ownOf,
  redact,
  reveals,
  strengthOf,
} from './state.ts';
import { advance, ownMoves } from './warlord.ts';

export { MOOD_IDS, MOODS, type Mood, STRENGTH, TRACK_LENGTH, TRACKS, type Track } from './board.ts';
export type { HundredsEvent } from './state.ts';
export type HundredsSummary = {
  mood: Mood;
  /** Items by track, and what they come to (Law 14.2.4.2). */
  hoard: Record<Track, { items: Item[]; strength: number }>;
  /** Clearings they oppress now, and what those would score (Law 14.6.2). */
  oppressed: ClearingId[];
  points: number;
  /** Cards drawn each Evening. */
  draw: number;
  /** In their Daylight: whether they command or advance, and how often they still can. */
  day: { step: Track; left: number } | null;
};

function summary(g: Game, seat: Seat): HundredsSummary {
  const track = (name: Track) => ({
    items: hoardOf(g, seat, name).map((x) => x.item),
    strength: strengthOf(g, seat, name),
  });
  const places = oppressed(g, seat);
  return {
    mood: ownOf(g, seat).mood,
    hoard: { command: track('command'), prowess: track('prowess') },
    oppressed: places,
    points: oppressionPoints(places.length),
    draw: drawCount(g, seat),
    day: dayOf(g, seat),
  };
}

/** Law 14.4.1, for whoever is about to place something next to a mob. */
function foretellRaze(g: Game, seat: Seat, who: Seat, { subject, from, to }: Option): string | null {
  if (subject?.type !== 'piece' || (subject.kind !== 'building' && subject.kind !== 'token')) return null;
  if (subject.seat !== who || to?.at !== 'clearing' || !isEnemy(g, seat, who)) return null;
  if ((from?.at === 'clearing' && from.clearing === to.clearing) || !hasMob(g, seat, to.clearing))
    return null;
  return 'There is a mob there. It removes your buildings and tokens when the next turn of the Hundreds begins.';
}

/** Law 14. */
export const hundreds: FactionModule<Own, HundredsEvent> = {
  id: 'hundreds',
  isMilitant: true,
  setupOrder: 'J',
  startsInCorner: true,
  pieces: {
    warrior: { kind: 'warrior', count: 20 },
    [WARLORD]: { kind: 'warrior', count: 1 },
    [STRONGHOLD]: { kind: 'building', count: 6 },
    [MOB]: { kind: 'token', count: 5 },
  },
  champions: { names: [WARLORD], staysPut: true }, // 14.2.2
  keepsItems: true, // 14.2.4
  initial: () => ({ mood: 'stubborn', looting: null }), // 14.3.4
  setup: 'hundreds.setup',
  phases: { birdsong: 'hundreds.birdsong', daylight: 'hundreds.daylight', evening: 'hundreds.evening' },
  offers: { daylight: 'none', evening: 'none' },
  frames: {
    'hundreds.setup': setup,
    'hundreds.birdsong': birdsong,
    'hundreds.daylight': daylight,
    'hundreds.evening': evening,
    'hundreds.advance': advance,
    'hundreds.spread': spread,
    'hundreds.jubilant': jubilant,
    'hundreds.overflow': overflow,
    'hundreds.trade': trade,
    'hundreds.loot': loot,
    'hundreds.muster': muster,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, STRONGHOLD), // 14.2.1
  evolve,
  redact,
  reveals,
  summary,
  hooks: {
    ownMoves,
    onItemCrafted: contempt,
    takesItem: gain,
    foretells: (g, { seat }, who, o) => foretellRaze(g, seat, who, o),
    ...battleHooks,
  },
};
