import type { FactionModule, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { suitsOf } from '../../rules/queries.ts';
import { aided } from './aid.ts';
import { askAlly, battleHooks } from './battle.ts';
import { birdsong } from './birdsong.ts';
import { type Character, type Relationship, STEPS } from './board.ts';
import { coerce } from './coerce.ts';
import { daylight } from './daylight.ts';
import { evening } from './evening.ts';
import { damage, hostile, removalHooks } from './hostility.ts';
import { drawCount, exhaust, itemLimit, readyItems } from './items.ts';
import { prospects } from './prospects.ts';
import { DECK, DONE, OPEN, questsIn } from './quests.ts';
import { charactersIn, setup } from './setup.ts';
import { instigated } from './special.ts';
import {
  characterOf,
  clearingOf,
  evolve,
  isHostile,
  type Own,
  type OwnEvent,
  record,
  redact,
  relatedTo,
  relationOf,
} from './state.ts';
import { ownMoves } from './travel.ts';

export type { Character, Relationship } from './board.ts';
export type { OwnEvent as VagabondEvent } from './state.ts';
export type VagabondSummary = {
  character: Character | null;
  relationships: Record<
    Seat,
    {
      status: Relationship;
      /** Aids that still count this turn. */
      aided: number;
      /** Aids needed for the next step, null if none. */
      needed: number | null;
    }
  >;
  /** The three open quests, and the completed ones, by id. */
  quests: { open: string[]; done: string[] };
  itemLimit: number;
  /** Cards drawn each Evening. */
  draw: number;
};

const summary = (g: Game, seat: Seat): VagabondSummary => ({
  character: characterOf(g, seat),
  relationships: Object.fromEntries(
    relatedTo(g, seat).map((other) => {
      const { status, aided } = relationOf(g, seat, other);
      return [other, { status, aided, needed: STEPS[status]?.aids ?? null }];
    }),
  ),
  quests: { open: [...questsIn(g, seat, OPEN)], done: [...questsIn(g, seat, DONE)] },
  itemLimit: itemLimit(g, seat),
  draw: drawCount(g, seat),
});

/** Law 9. */
export const vagabond: FactionModule<Own, OwnEvent> = {
  id: 'vagabond',
  setupOrder: 'D',
  dealtBeside: { of: charactersIn, count: 1 },
  pieces: { pawn: { kind: 'pawn', count: 1 } },
  keepsItems: true, // 9.2.5, 14.2.5
  piles: { [DECK]: 'none', [OPEN]: 'all', [DONE]: 'all' },
  initial: () => ({ character: null, relations: {} }),
  setup: 'vagabond.setup',
  phases: { birdsong: 'vagabond.birdsong', daylight: 'vagabond.daylight', evening: 'vagabond.evening' },
  offers: { daylight: 'none' },
  frames: {
    'vagabond.setup': setup,
    'vagabond.birdsong': birdsong,
    'vagabond.daylight': daylight,
    'vagabond.evening': evening,
    'vagabond.aid': aided,
    'vagabond.ally': askAlly,
    'vagabond.instigate': instigated,
    'vagabond.coerce': coerce,
    'vagabond.hostile': hostile,
    'vagabond.damage': damage,
  },
  // 9.2.1 and 9.5.8. Not limited to once per turn, since a hammer that is face up again can be used again.
  crafters(g, seat) {
    const here = clearingOf(g, seat);
    const suits = here === null ? [] : suitsOf(g, here);
    return readyItems(g, seat, 'hammer').map(({ id }) => ({ id, suits, ...(here !== null && { at: here }) }));
  },
  activate: exhaust,
  evolve,
  redact,
  summary,
  prospects,
  habits: { explore: 3, quest: 3, aid: 2, craft: 2, move: 2, strike: 0.5 },
  hooks: {
    movesWithoutRule: () => true, // 9.2.3
    ownMoves,
    formsCoalitions: true, // 9.2.8
    // 9.2.9.3.4
    onCoalition(c, { seat }, partner) {
      if (!isHostile(c, seat, partner)) return;
      record(c, seat, { type: 'relationshipChanged', seat: partner, status: 'indifferent' });
    },
    ...battleHooks,
    ...removalHooks,
  },
};
/** Law 9.7. */
export const secondVagabond: typeof vagabond = {
  ...vagabond,
  id: 'vagabond-2',
  secondOf: 'vagabond',
};
