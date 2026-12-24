import type { FactionModule } from './module.ts';
import type { Location, SeatState } from './types.ts';

/** Where the warriors with names of their own are, of those on the map (Law 14.2.2, 18.2.4). */
export function championsOf(st: SeatState, module: FactionModule | undefined): Record<string, Location> {
  const [only] = module?.champions?.names ?? [];
  // Games from before there could be several.
  if (!st.champions && st.champion && only) return { [only]: { at: 'clearing', clearing: st.champion } };
  return st.champions ?? {};
}
