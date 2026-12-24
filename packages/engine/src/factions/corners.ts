import type { Option } from '../core/decisions.ts';
import type { Ctx, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { inClearing, placePieces } from '../rules/pieces.ts';
import { canPlace, cornersOf, oppositeOf } from '../rules/queries.ts';
import { homelandsFor, isAdvanced, type Wish } from './homelands.ts';

/** Where a faction that starts in a corner may do so: opposite somebody else, if it can (such as Law 7.3.2). */
/** Those that nobody closes to the seat, such as the Furious Protector. */
export function openCorners(g: Game, seat: Seat): ClearingId[] {
  const all = cornersOf(g);
  const open = all.filter((at) => canPlace(g, seat, 'warrior', at));
  return open.length > 0 ? open : all;
}
/** Starting warriors in each of these clearings, but for those where they can't be placed. */
export function garrison(c: Ctx, seat: Seat, places: ClearingId[], each: number) {
  for (const at of places) if (canPlace(c, seat, 'warrior', at)) placePieces(c, seat, 'warrior', at, each);
}

/** A corner, or in the advanced setup a homeland like this. */
export const startsFor = (g: Game, seat: Seat, wish: Wish): ClearingId[] =>
  isAdvanced(g) ? homelandsFor(g, seat, wish) : startingCorners(g, seat);
export function settle(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at, ...(isAdvanced(c) && { isHomeland: true }) });
}

export function startingCorners(g: Game, seat: Seat): ClearingId[] {
  const homes = g.s.seats.flatMap((s) => s.home ?? []);
  const isFree = (at: ClearingId) => !homes.includes(at);
  const open = openCorners(g, seat).filter(isFree);
  // If the only corners left are closed to them, they start in one of them all the same.
  const free = open.length > 0 ? open : cornersOf(g).filter(isFree);
  const opposite = free.filter((at) => homes.includes(oppositeOf(g, at) ?? ''));
  return opposite.length > 0 ? opposite : free;
}

/** One option for each of those corners, shown with the piece that goes there. */
export const cornerOptions = (seat: Seat, corners: ClearingId[], subject: Option['subject']): Option[] =>
  corners.map((at) => ({
    id: `start:${at}`,
    action: 'start',
    label: 'Start here',
    ...(subject && { subject }),
    from: { at: 'supply', seat },
    to: inClearing(at),
  }));
