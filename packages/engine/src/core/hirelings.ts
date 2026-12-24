import type { FactionModule, Rules } from './module.ts';
import type { GameState, HirelingState, Seat, SeatState } from './types.ts';

/*
 * Hirelings (Law 22) have pieces, but no turn, hand or score. Their pieces belong to seats after those of the players,
 * so that everything that asks whose a piece is works for them too.
 */

export const isHireling = (s: GameState, seat: Seat): boolean => seat >= s.seats.length;
export const hirelingIn = (s: GameState, seat: Seat): HirelingState | undefined =>
  s.hirelings?.[seat - s.seats.length];
export const hirelingSeats = (s: GameState): Seat[] => (s.hirelings ?? []).map((_, i) => s.seats.length + i);

/** Whoever controls it, or the player themselves. Null for a hireling that nobody has. */
export const controllerOf = (s: GameState, seat: Seat): Seat | null =>
  isHireling(s, seat) ? (hirelingIn(s, seat)?.controller ?? null) : seat;
/** The player that it stands with, or the hireling itself if nobody has it (Law 22.3.1, 22.3.2). */
export const sideOf = (s: GameState, seat: Seat): Seat => controllerOf(s, seat) ?? seat;
/** Who makes its choices. Without a controller, the current player does (Law 1.1.3). */
export const decider = (s: GameState, seat: Seat): Seat => controllerOf(s, seat) ?? s.turn.seat;

export function seatState(s: GameState, seat: Seat): SeatState {
  const st = s.seats[seat] ?? hirelingIn(s, seat)?.state;
  if (!st) throw new Error(`no seat ${seat}`);
  return st;
}
export function moduleOf(rules: Rules, { faction }: Pick<SeatState, 'faction'>): FactionModule {
  const module = rules.factions[faction] ?? rules.hirelings[faction];
  if (!module) throw new Error(`unknown faction ${faction}`);
  return module;
}
