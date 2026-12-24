import { isHireling } from '../core/hirelings.ts';
import type { Ctx, Game } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { seatOf, seatsFromCurrent } from './hooks.ts';

export interface Points {
  seat: Seat;
  /** Can be negative, but a score never drops below zero. */
  points: number;
  reason: string;
}

/** Without a score marker there are no points to score (Law 3.3.1). Brazen Demagogue leaves it on the track. */
export function isScoring(g: Game, seat: Seat): boolean {
  if (isHireling(g.s, seat)) return false; // 22.3.6
  const { victory } = seatOf(g, seat);
  return victory.type === 'points' || (victory.type === 'dominance' && !!victory.keepsScore);
}

/** Score simultaneously, then check for a win. Seats without a score marker score nothing (Law 3.3.1). */
export function score(c: Ctx, entries: Points[]) {
  for (const { seat, points, reason } of entries) {
    const st = seatOf(c, seat);
    if (!isScoring(c, seat)) continue;
    const change = Math.max(points, -st.score);
    if (change === 0) continue;
    const before = st.score;
    c.emit({ type: 'scored', seat, points: change, reason });
    // Law 22.1.1. On the way to a higher space it enters every one before it.
    for (const space of c.s.hiring?.markers ?? [])
      if (before < space && space <= st.score) c.emit({ type: 'hirelingEarned', seat, space });
  }
  // Law 3.1.1: on a simultaneous finish, closest clockwise to the current player wins, current player first.
  const winner = seatsFromCurrent(c).find(
    (seat) => isScoring(c, seat) && seatOf(c, seat).score >= c.s.setup.targetScore,
  );
  if (winner !== undefined) win(c, winner);
}

/** Ends the game at once. Whoever is in a coalition with the winner also wins (Law 9.2.8). */
export function win(c: Ctx, seat: Seat) {
  const partners = [...c.s.seats.keys()].filter((other) => {
    const { victory } = seatOf(c, other);
    return victory.type === 'coalition' && victory.with === seat;
  });
  c.emit({ type: 'gameWon', winners: [seat, ...partners] });
}
