import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { basesOf, nextSympathy, placedOf } from './board.ts';
import { sites } from './revolt.ts';
import { supportersOf } from './supporters.ts';

const PER_OFFICER = 0.4;
const PER_BASE = 0.6;
const PER_SUPPORTER = 0.25;
const NEXT_SYMPATHY = 0.4;
const FIRST_BASE = 1;

/** The Alliance grow slowly: supporters become sympathy and bases, and bases bring officers and cards. */
export function prospects(g: Game, seat: Seat, rounds: number): number {
  const bases = basesOf(g, seat).length;
  const officers = seatOf(g, seat).boxed;
  return (
    rounds * (PER_OFFICER * Math.min(officers, 5) + PER_BASE * bases) +
    PER_SUPPORTER * Math.min(supportersOf(g, seat).length, 8) +
    NEXT_SYMPATHY * (nextSympathy(g, seat)?.points ?? 0) * Math.min(rounds, 2) +
    (bases === 0 && placedOf(g, seat) > 0 && sites(g, seat).length > 0 ? FIRST_BASE : 0)
  );
}
