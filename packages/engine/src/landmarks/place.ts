import type { Game } from '../core/module.ts';
import type { ClearingId, LandmarkId } from '../core/types.ts';
import { mapOf } from '../rules/queries.ts';

export const landmarkAt = (g: Game, id: LandmarkId): ClearingId | undefined =>
  mapOf(g).landmarks?.find((x) => x.id === id)?.at;
