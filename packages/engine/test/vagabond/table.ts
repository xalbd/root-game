import { expect } from 'vitest';
import type { Character, Relationship } from '../../src/factions/vagabond/board.ts';
import type { Own } from '../../src/factions/vagabond/state.ts';
import type {
  ClearingId,
  Ctx,
  FactionId,
  GameState,
  HeldItem,
  Item,
  Phase,
  Seat,
  VagabondSummary,
} from '../../src/index.ts';
import { deal, put, Scene, type World } from '../scene.ts';

/*
 * The Vagabond in seat 0 on the test map. b2 is next to every other clearing.
 *   a1 fox     b1 rabbit R  c1 mouse
 *   a2 mouse R b2 fox R     c2 rabbit
 *   a3 rabbit  b3 mouse     c3 fox
 */

export type Arrange = (s: GameState) => void;
export interface Start {
  at?: ClearingId;
  forest?: string;
  /** Such as `boot`, `sword2`, `tea:e` for exhausted, `bag:d` for damaged and `tea3:ed` for both. */
  items?: string[];
  character?: Character;
  relations?: Record<Seat, Relationship>;
  hand?: string[];
  quests?: string[];
  others?: FactionId[];
  also?: Arrange;
}

export const item = (text: string): HeldItem => {
  const [id = '', state = ''] = text.split(':');
  return {
    id,
    item: id.replace(/\d$/, '') as Item,
    exhausted: state.includes('e'),
    damaged: state.includes('d'),
  };
};
const arranged = (start: Start, seat: Seat) => (s: GameState) => {
  const { at = 'a1', forest, items = [], character = 'ranger', relations = {} } = start;
  if (forest) s.pawns[seat] = { at: 'forest', forest };
  else put(s, seat, 'pawn', at);
  const st = s.seats[seat];
  if (!st) throw new Error('no such seat');
  st.items = items.map(item);
  st.own = {
    character,
    relations: Object.fromEntries(Object.entries(relations).map(([x, status]) => [x, { status, aided: 0 }])),
  } satisfies Own;
  st.piles.quests = [...(start.quests ?? [])];
  deal(s, seat, ...(start.hand ?? []));
  start.also?.(s);
};

/** Their own turn, from the start of a phase. */
export const from = (phase: Phase, start: Start, world?: World) =>
  new Scene(
    ['vagabond', ...(start.others ?? ['marquise'])],
    (s) => {
      arranged(start, 0)(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
      s.turn.phase = phase;
    },
    undefined,
    world,
  );
export const daylight = (start: Start, world?: World) => from('daylight', start, world);
/** One rule in the turn of the Vagabond. */
export const during = (start: Start, run: (c: Ctx) => void) =>
  new Scene(['vagabond', ...(start.others ?? ['marquise'])], arranged(start, 0), run);
/** The Vagabond in seat 1, in the turn of the Marquise in seat 0. */
export const visiting = (start: Start, run: (c: Ctx) => void) =>
  new Scene(['marquise', 'vagabond', ...(start.others ?? [])], arranged(start, 1), run);

export const summaryOf = (s: Scene, seat: Seat = 0) => s.view(null).seats[seat]?.summary as VagabondSummary;
export const statusOf = (s: Scene, to: Seat = 1, seat: Seat = 0) =>
  summaryOf(s, seat).relationships[to]?.status;
/** As they are written in `Start`. */
export const itemsOf = (s: Scene, seat: Seat = 0) =>
  (s.state.seats[seat]?.items ?? []).map((i) => {
    const state = `${i.exhausted ? 'e' : ''}${i.damaged ? 'd' : ''}`;
    return state ? `${i.id}:${state}` : i.id;
  });
export const scoreOf = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
export const offered = (s: Scene, action: string) =>
  s
    .decision()
    .options.filter((o) => o.action === action)
    .map((o) => o.id);
export const paramOf = (s: Scene, optionId: string) =>
  s.decision().options.find((o) => o.id === optionId)?.param;
export function refused(s: Scene, action: string, reason: RegExp, lawRef: string) {
  expect(offered(s, action)).toEqual([]);
  const why = s.decision().unavailable.find((u) => u.action === action);
  expect(why?.reason).toMatch(reason);
  expect(why?.lawRef).toBe(lawRef);
}
