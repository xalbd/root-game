import type { Ctx, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { score } from '../../rules/score.ts';
import { birdsIn, columns, columnZone } from './decree.ts';
import { leadersLeft } from './leaders.ts';
import { type EyrieEvent, ownOf } from './state.ts';

/** Points they would lose now: a score never drops below zero, and without a score marker there is none (3.3.1). */
export function turmoilCost(g: Game, seat: Seat): number {
  const { score: points, victory } = seatOf(g, seat);
  return victory.type === 'points' ? Math.min(birdsIn(g, seat), points) : 0;
}

/** Law 7.7, up to the point where they choose a new leader. Returns what to tell them when they do. */
export function fallIntoTurmoil(c: Ctx, seat: Seat): string {
  const before = seatOf(c, seat).score;
  score(c, [{ seat, points: -birdsIn(c, seat), reason: 'turmoil' }]); // 7.7.1
  for (const column of columns) {
    for (const card of [...(seatOf(c, seat).piles[column] ?? [])]) {
      discard(c, seat, card, columnZone(seat, column)); // 7.7.2
    }
  }
  const say = (event: EyrieEvent) => c.emit({ type: 'faction', seat, event });
  const { leader } = ownOf(c, seat);
  if (leader) say({ type: 'leaderDeposed', leader }); // 7.7.3
  if (leadersLeft(c, seat).length === 0) say({ type: 'newClutch' }); // 7.7.3.1
  const lost = before - seatOf(c, seat).score;
  const cost = lost > 0 ? ` You lost ${lost} ${lost === 1 ? 'point' : 'points'}.` : '';
  return `Turmoil!${cost} Choose a new leader`;
}
