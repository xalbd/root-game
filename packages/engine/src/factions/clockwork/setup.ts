import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { cornersOf, oppositeOf } from '../../rules/queries.ts';
import { openCorners } from '../corners.ts';

export const atRandom = <T>(c: Ctx, list: readonly T[]): T | undefined => list[c.random(list.length)];

/** A corner where no other bot starts and, if there is one, opposite somebody (such as 5.3.2). */
export function botCorners(g: Game, seat: Seat): ClearingId[] {
  const homesOf = (seats: Seat[]) => seats.flatMap((x) => g.s.seats[x]?.home ?? []);
  const all = [...g.s.seats.keys()];
  const taken = homesOf(all.filter((x) => isAutomaton(g, x)));
  const isFree = (at: ClearingId) => !taken.includes(at) && !homesOf(all).includes(at);
  const open = openCorners(g, seat).filter(isFree);
  const free = open.length > 0 ? open : cornersOf(g).filter(isFree);
  const homes = homesOf(all);
  const opposite = free.filter((at) => homes.includes(oppositeOf(g, at) ?? ''));
  return opposite.length > 0 ? opposite : free;
}
