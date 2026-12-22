import type { Param } from '../../core/decisions.ts';
import type { ClearingId, Json } from '../../core/types.ts';

/** How many pieces in which clearing. */
export type Spread = Record<ClearingId, number>;

export const countPlaces = (places: readonly ClearingId[]): Spread => {
  const n: Spread = {};
  for (const at of places) n[at] = (n[at] ?? 0) + 1;
  return n;
};
export const sum = (spread: Spread): number => Object.values(spread).reduce((a, b) => a + b, 0);

/** The only way to spread `total` pieces within these limits, or null if there is a choice. */
function onlyWay(total: number, max: Spread): Spread | null {
  const [only, ...others] = Object.keys(max);
  if (total === 0 || only === undefined) return {};
  if (total >= sum(max)) return max;
  return others.length === 0 ? { [only]: total } : null;
}

/** What to ask, if the player has a choice. */
export const spreadParam = (total: number, max: Spread): { param?: Param } =>
  onlyWay(total, max) ? {} : { param: { type: 'allocate', total, max } };

/** The player's answer to `spreadParam`, or the only way there is. */
export const chosenSpread = (total: number, max: Spread, param: Json | undefined): Spread =>
  onlyWay(total, max) ?? (param as Spread);
