import { getCard } from '../../content/index.ts';
import type { Game } from '../../core/module.ts';
import type { CardId, CardSuit, ClearingId, Seat, Zone } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { suitsOf } from '../../rules/queries.ts';
import { LEADERS } from './leaders.ts';
import { type Column, orderKey, ownOf } from './state.ts';

/** From left to right. Each is also the name of the pile with its cards. */
export const COLUMNS: Record<Column, string> = {
  recruit: 'Recruit',
  move: 'Move',
  battle: 'Battle',
  build: 'Build',
};
export const columns = Object.keys(COLUMNS) as Column[];
export const columnZone = (seat: Seat, column: Column): Zone => ({ zone: 'pile', seat, pile: column });

/** One card in the Decree. A Loyal Vizier has no `card`, since it isn't part of the deck (Law 7.3.4). */
export interface Order {
  key: string;
  column: Column;
  card: CardId | null;
  suit: CardSuit;
}
export const nameOf = ({ card }: Order): string => (card ? getCard(card).name : 'Loyal Vizier');

export function ordersIn(g: Game, seat: Seat, column: Column): Order[] {
  const { leader } = ownOf(g, seat);
  const viziers = leader && LEADERS[leader].viziers.includes(column) ? [null] : [];
  return [...viziers, ...(seatOf(g, seat).piles[column] ?? [])].map((card) => ({
    key: orderKey(column, card),
    column,
    card,
    suit: card ? getCard(card).suit : 'bird',
  }));
}

export function isDone(g: Game, seat: Seat, { key }: Order): boolean {
  const { turn, orders } = ownOf(g, seat).carriedOut;
  return turn === g.s.turn.number && orders.includes(key);
}
export const openOrders = (g: Game, seat: Seat, column: Column): Order[] =>
  ordersIn(g, seat, column).filter((o) => !isDone(g, seat, o));
/** Law 7.5.2: the leftmost column with something left to do. */
export const currentColumn = (g: Game, seat: Seat): Column | undefined =>
  columns.find((column) => openOrders(g, seat, column).length > 0);

/** That of the latest order, while a battle or anything else that it set off is still going on. */
export function unsettledColumn(g: Game, seat: Seat): Column | undefined {
  const asked = g.s.pending[0];
  if (!asked || asked.kind.startsWith('eyrie.')) return;
  return columns.findLast((column) => ordersIn(g, seat, column).some((o) => isDone(g, seat, o)));
}

/** Law 7.7.1. */
export const birdsIn = (g: Game, seat: Seat): number =>
  columns.flatMap((column) => ordersIn(g, seat, column)).filter((o) => o.suit === 'bird').length;

export const allows = (g: Game, { suit }: Order, at: ClearingId): boolean =>
  suit === 'bird' || suitsOf(g, at).includes(suit);
