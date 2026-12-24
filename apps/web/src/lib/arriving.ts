import type { Seat } from '@root/engine';
import { create } from 'zustand';
import type { Thing } from './choose.ts';

/** Warriors that are still on their way to where the map already has them, so that nobody sees them twice. */
export const useArriving = create<Record<string, number>>(() => ({}));

/** `champion` is the name of the one that isn't counted with the others. */
const keyOf = (seat: Seat, to: Thing, champion = '') => `${seat} ${to}${champion && ` ${champion}`}`;

/** Returns how to say that they have arrived. That may be said more than once. */
export function setOut(seat: Seat, to: Thing, count: number, champion?: string): () => void {
  const key = keyOf(seat, to, champion);
  const add = (n: number) => useArriving.setState((all) => ({ [key]: (all[key] ?? 0) + n }));
  add(count);
  let isThere = false;
  return () => {
    if (!isThere) add(-count);
    isThere = true;
  };
}

export const useArrivingAt = (seat: Seat, to: Thing, champion?: string) =>
  useArriving((all) => all[keyOf(seat, to, champion)] ?? 0);
