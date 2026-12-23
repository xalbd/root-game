import type { Option } from '../core/decisions.ts';
import type { Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { inClearing } from '../rules/pieces.ts';
import { cornersOf, oppositeOf } from '../rules/queries.ts';

/** Where a faction that starts in a corner may do so: opposite somebody else, if it can (such as Law 7.3.2). */
export function startingCorners(g: Game): ClearingId[] {
  const homes = g.s.seats.flatMap((s) => s.home ?? []);
  const free = cornersOf(g).filter((at) => !homes.includes(at));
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
