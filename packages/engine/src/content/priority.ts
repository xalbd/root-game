import type { ClearingId } from '../core/types.ts';
import { getMap } from './index.ts';

/**
 * Law of Rootbotics 3.1: the priority markers of each map, from the first to the last. They are not the numbers that
 * our clearings have.
 */
const MARKERS: Record<string, number[]> = {
  autumn: [1, 3, 12, 9, 2, 8, 11, 10, 5, 4, 7, 6],
  winter: [1, 4, 12, 9, 2, 3, 8, 11, 10, 5, 6, 7],
  lake: [12, 3, 9, 4, 8, 2, 1, 6, 11, 5, 7, 10],
  mountain: [1, 3, 12, 10, 2, 7, 11, 6, 4, 5, 8, 9],
};

/** Leder has no markers for the Marsh and the Gorge. As on the others, the corners come first there. */
export function markersOf(map: string): ClearingId[] {
  const own = MARKERS[map];
  if (own) return own.map((n) => `c${n}`);
  const { clearings, opposites } = getMap(map);
  const corners = opposites.flat();
  const inOrder = clearings.map(({ id }) => id);
  return [...inOrder.filter((id) => corners.includes(id)), ...inOrder.filter((id) => !corners.includes(id))];
}
