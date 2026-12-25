import { markersOf } from '../../content/priority.ts';
import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { factionOf, seatOf } from '../../rules/hooks.ts';
import { enemyPlayersOf, hasPawnAt, mapOf, matchesClearing, piecesAt } from '../../rules/queries.ts';
import { orderOf } from './order.ts';

/** 2.1: by priority. The Pass counts as the first of them, and as the last (12.2.2). */
export function byPriority(g: Game, places: readonly ClearingId[], from: 'highest' | 'lowest' = 'highest') {
  const { tower } = mapOf(g);
  const pass = g.s.setup.map === 'mountain' ? tower : undefined;
  const all = markersOf(g.s.setup.map);
  const order = from === 'highest' ? all : all.toReversed();
  const rank = (at: ClearingId) => (at === pass ? -1 : order.indexOf(at));
  return [...places].sort((a, b) => rank(a) - rank(b));
}

/** Sorts by the first of these numbers, the most first, then by the next. What is still tied keeps its order. */
export const mostFirst = <T>(list: readonly T[], ...by: ((x: T) => number)[]): T[] =>
  [...list].sort((a, b) => by.map((f) => f(b) - f(a)).find((n) => n !== 0) ?? 0);

/** 2.2: by the letters on the faction boards. */
export const bySetup = (g: Game, seats: readonly Seat[]): Seat[] =>
  [...seats].sort((a, b) => factionOf(g, a).setupOrder.localeCompare(factionOf(g, b).setupOrder));
export const pointsOf = (g: Game, seat: Seat): number => seatOf(g, seat).score;

/** Every piece of a player there, the pawn too. */
export const countAt = (g: Game, at: ClearingId, seat: Seat, kinds = ['warrior', 'building', 'token']) =>
  piecesAt(g, at, seat)
    .filter((p) => kinds.includes(p.kind))
    .reduce((n, p) => n + p.count, 0) + (kinds.length === 3 && hasPawnAt(g, at, seat) ? 1 : 0);
export const enemiesAt = (g: Game, at: ClearingId, seat: Seat, kinds?: string[]): number =>
  enemyPlayersOf(g, seat).reduce((n, other) => n + countAt(g, at, other, kinds), 0);

/** 2.7: whether a clearing matches the order card. */
export function isOrdered(g: Game, seat: Seat, at: ClearingId): boolean {
  const card = orderOf(g, seat);
  return card !== null && matchesClearing(g, card, at);
}
