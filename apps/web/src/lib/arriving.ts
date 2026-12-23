import type { ClearingId, Seat } from '@root/engine';
import { create } from 'zustand';

/** Warriors that are still on their way to where the map already has them, so that nobody sees them twice. */
export const useArriving = create<Record<string, number>>(() => ({}));

const keyOf = (seat: Seat, to: ClearingId) => `${seat} ${to}`;

/** Returns how to say that they have arrived. That may be said more than once. */
export function setOut(seat: Seat, to: ClearingId, count: number): () => void {
  const key = keyOf(seat, to);
  const add = (n: number) => useArriving.setState((all) => ({ [key]: (all[key] ?? 0) + n }));
  add(count);
  let isThere = false;
  return () => {
    if (!isThere) add(-count);
    isThere = true;
  };
}

export const useArrivingAt = (seat: Seat, to: ClearingId | null) =>
  useArriving((all) => (to === null ? 0 : (all[keyOf(seat, to)] ?? 0)));
