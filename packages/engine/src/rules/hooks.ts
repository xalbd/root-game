import { findCard } from '../content/index.ts';
import { mapFor } from '../content/terrain.ts';
import type { FactionModule, Game, Hooks, Self } from '../core/module.ts';
import type { Seat, SeatState } from '../core/types.ts';

export function seatOf(g: Game, seat: Seat): SeatState {
  const st = g.s.seats[seat];
  if (!st) throw new Error(`no seat ${seat}`);
  return st;
}

export function factionOf(g: Game, seat: Seat): FactionModule {
  const { faction } = seatOf(g, seat);
  const module = g.rules.factions[faction];
  if (!module) throw new Error(`unknown faction ${faction}`);
  return module;
}

export interface Source {
  self: Self;
  hooks: Hooks;
}

/** What changes the rules for one seat: its faction first, then the effects it has crafted, then landmarks (Law 24). */
export function sourcesOf(g: Game, seat: Seat): Source[] {
  const { hooks } = factionOf(g, seat);
  const found: Source[] = hooks ? [{ self: { seat, card: null }, hooks }] : [];
  for (const card of seatOf(g, seat).play) {
    const info = findCard(card);
    const effect = info?.kind === 'effect' ? g.rules.effects[info.effect] : undefined;
    if (effect?.hooks) found.push({ self: { seat, card }, hooks: effect.hooks });
  }
  for (const { id } of mapFor(g.s.setup.map, g.s.terrain).landmarks ?? []) {
    const there = g.rules.landmarks[id]?.hooks;
    if (there) found.push({ self: { seat, card: null, landmark: id }, hooks: there });
  }
  return found;
}

/** Everybody, starting with the player whose turn it is. */
export function seatsFromCurrent(g: Game): Seat[] {
  const n = g.s.seats.length;
  return Array.from({ length: n }, (_, i) => (g.s.turn.seat + i) % n);
}

export const allSources = (g: Game): Source[] => seatsFromCurrent(g).flatMap((seat) => sourcesOf(g, seat));

/** Whether anything gives this seat an ability. */
export const some = (g: Game, seat: Seat, ask: (hooks: Hooks, self: Self) => boolean | undefined): boolean =>
  sourcesOf(g, seat).some(({ hooks, self }) => ask(hooks, self) === true);

/** The first answer anything gives for this seat. */
export function first<T>(
  g: Game,
  seat: Seat,
  ask: (hooks: Hooks, self: Self) => T | undefined,
): T | undefined {
  for (const { hooks, self } of sourcesOf(g, seat)) {
    const answer = ask(hooks, self);
    if (answer !== undefined) return answer;
  }
  return undefined;
}
