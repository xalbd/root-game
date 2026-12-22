import type { Ctx } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { seatOf, seatsFromCurrent } from './hooks.ts';

export interface Points {
  seat: Seat;
  /** Can be negative, but a score never drops below zero. */
  points: number;
  reason: string;
}

/** Score simultaneously, then check for a win. Seats without a score marker score nothing (Law 3.3.1). */
export function score(c: Ctx, entries: Points[]) {
  for (const { seat, points, reason } of entries) {
    const st = seatOf(c, seat);
    if (st.victory.type !== 'points') continue;
    const change = Math.max(points, -st.score);
    if (change !== 0) c.emit({ type: 'scored', seat, points: change, reason });
  }
  // Law 3.1.1: on a simultaneous finish, closest clockwise to the current player wins, current player first.
  const winner = seatsFromCurrent(c).find((seat) => {
    const st = seatOf(c, seat);
    return st.victory.type === 'points' && st.score >= c.s.setup.targetScore;
  });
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
