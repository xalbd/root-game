import { findCard } from '../content/index.ts';
import { mapFor } from '../content/terrain.ts';
import { controllerOf, hirelingSeats, isHireling, moduleOf, seatState } from '../core/hirelings.ts';
import { remembered } from '../core/memory.ts';
import type { FactionModule, Game, Hooks, Self } from '../core/module.ts';
import type { Seat, SeatState } from '../core/types.ts';

/** Of a player or a hireling. */
export const seatOf = (g: Game, seat: Seat): SeatState => seatState(g.s, seat);
export const factionOf = (g: Game, seat: Seat): FactionModule => moduleOf(g.rules, seatOf(g, seat));

export const isAutomaton = (g: Game, seat: Seat): boolean => factionOf(g, seat).automaton !== undefined;

export interface Source {
  self: Self;
  hooks: Hooks;
}

/**
 * What changes the rules for one seat: its faction first, then the effects it has crafted, then landmarks (Law 24), then
 * the hirelings it controls (22). A hireling has nothing but its own abilities (22.3.5).
 */
export const sourcesOf = (g: Game, seat: Seat): readonly Source[] =>
  remembered(g, `sources ${seat}`, () => findSources(g, seat));
function findSources(g: Game, seat: Seat): Source[] {
  const { hooks } = factionOf(g, seat);
  const found: Source[] = hooks ? [{ self: { seat, card: null }, hooks }] : [];
  if (isHireling(g.s, seat)) return found;
  for (const card of seatOf(g, seat).play) {
    const info = findCard(card);
    const effect = info?.kind === 'effect' ? g.rules.effects[info.effect] : undefined;
    if (effect?.hooks) found.push({ self: { seat, card }, hooks: effect.hooks });
  }
  for (const { id } of mapFor(g.s.setup.map, g.s.terrain).landmarks ?? []) {
    const there = g.rules.landmarks[id]?.hooks;
    if (there) found.push({ self: { seat, card: null, landmark: id }, hooks: there });
  }
  for (const h of hirelingSeats(g.s)) {
    if (controllerOf(g.s, h) !== seat) continue;
    const { faction: id } = seatOf(g, h);
    for (const [part, controls] of (g.rules.hirelings[id]?.controls ?? []).entries())
      found.push({ self: { seat, card: null, hireling: { id, seat: h, part } }, hooks: controls });
  }
  return found;
}

/** Everybody, starting with the player whose turn it is. */
export function seatsFromCurrent(g: Game): Seat[] {
  const n = g.s.seats.length;
  return Array.from({ length: n }, (_, i) => (g.s.turn.seat + i) % n);
}

/** Everybody with pieces: the players, and then the hirelings (Law 22). */
export const partiesOf = (g: Game): Seat[] => [...g.s.seats.keys(), ...hirelingSeats(g.s)];

export const allSources = (g: Game): Source[] =>
  [...seatsFromCurrent(g), ...hirelingSeats(g.s)].flatMap((seat) => sourcesOf(g, seat));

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
