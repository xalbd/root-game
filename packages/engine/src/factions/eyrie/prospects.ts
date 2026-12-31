import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { inSupply } from '../../rules/queries.ts';
import { drawCount, eveningPoints } from './board.ts';
import { birdsIn, columns, ordersIn } from './decree.ts';
import { waysFor } from './orders.ts';

/** Roosts score again every Evening, though some may be lost until then. */
const LASTING = 0.6;
const PER_CARD = 0.3;
/** What each order in the Decree is worth every turn. */
const PER_ORDER = 0.6;
/** More of them than this are more of a danger than a help. */
const MANY_ORDERS = 7;
/** How likely it is that an order that can't be carried out now still can't when its turn comes. */
const RISK = 0.5;
/** The Loyal Viziers, which are left after turmoil (Law 7.7.3). */
const VIZIERS = 2;
/** The rest of a turn. */
const LOST_TURN = 1.5;

/** The likelihood of turmoil in the next turn. */
function danger(g: Game, seat: Seat): number {
  let safe = 1;
  for (const column of columns) {
    for (const [suit, orders] of Map.groupBy(ordersIn(g, seat, column), (o) => o.suit)) {
      const ways = waysFor(g, seat, column, suit);
      // Every new roost needs a place of its own. The others can do the same thing again.
      const missing = column === 'build' ? orders.length - ways : ways === 0 ? 1 : 0;
      if (missing > 0) safe *= (1 - RISK) ** missing;
    }
  }
  return 1 - safe;
}
/** The turns until there are no pieces left to carry out the Decree with. */
function turnsLeft(g: Game, seat: Seat): number {
  const last = (column: 'build' | 'recruit', pieces: number) =>
    pieces / (ordersIn(g, seat, column).length || 1);
  return Math.min(last('build', inSupply(g, seat, 'roost')), last('recruit', inSupply(g, seat, 'warrior')));
}

/** The Eyrie score for their roosts turn after turn, as long as they can follow the Decree. */
export function prospects(g: Game, seat: Seat, rounds: number): number {
  const orders = columns.flatMap((column) => ordersIn(g, seat, column)).length;
  const decree = (count: number) => rounds * PER_ORDER * Math.min(count, MANY_ORDERS);
  // Turmoil that is certain, but far away, counts for less.
  const ahead = Math.max(0, 1 - turnsLeft(g, seat) / Math.max(1, rounds));
  // Never more than turmoil itself costs, or it would look like a way out.
  const turmoil = decree(orders) - decree(VIZIERS) + LOST_TURN + birdsIn(g, seat);
  return (
    rounds * (LASTING * eveningPoints(g, seat) + PER_CARD * (drawCount(g, seat) - 1)) +
    decree(orders) -
    Math.max(danger(g, seat), ahead) * turmoil
  );
}
