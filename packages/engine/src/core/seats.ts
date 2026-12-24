import type { FactionModule } from './module.ts';
import type { FactionId, SeatState } from './types.ts';

/** Whoever hasn't chosen a faction yet (Law 19.8.3). It has no pieces, and never has a turn. */
export const UNDRAFTED: FactionId = 'undrafted';

/** A player or a hireling with all its pieces in the supply. */
export const seatFor = (m: FactionModule): SeatState => ({
  faction: m.id,
  score: 0,
  victory: { type: 'points' },
  home: null,
  supply: Object.fromEntries(
    Object.entries(m.pieces).flatMap(([name, { kind, count }]) => (kind === 'pawn' ? [] : [[name, count]])),
  ),
  ...(m.champions && { champions: {} }),
  boxed: 0,
  ...(m.boxes && { boxes: Object.fromEntries(m.boxes.map((name) => [name, {}])) }),
  items: [],
  play: [],
  piles: Object.fromEntries(Object.keys(m.piles ?? {}).map((name) => [name, []])),
  own: m.initial(),
});
