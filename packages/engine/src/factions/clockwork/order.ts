import { getCard } from '../../content/index.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, CardSuit, Seat, Suit, Zone } from '../../core/types.ts';
import { discard, drawInto } from '../../rules/cards.ts';
import { obstacle, takeItem } from '../../rules/craft.ts';
import { factionOf, seatOf } from '../../rules/hooks.ts';

/** The pile with the order card, which everybody sees (Law of Rootbotics 2.7). */
export const ORDER = 'orders';
export const orderZone = (seat: Seat): Zone => ({ zone: 'pile', seat, pile: ORDER });

export function orderOf(g: Game, seat: Seat): CardId | null {
  const own = factionOf(g, seat).automaton?.orderCard;
  return own ? own(g, seat) : (seatOf(g, seat).piles[ORDER]?.[0] ?? null);
}
/** Null only between turns, or if there are no cards left at all. */
export function orderSuit(g: Game, seat: Seat): CardSuit | null {
  const card = orderOf(g, seat);
  return card === null ? null : getCard(card).suit;
}

/** Our ruling: the boards of the bots have nothing for frogs (16.2.1.1), so a frog card counts as a bird there. */
export function boardSuit(card: CardId): Suit | 'bird' {
  const { suit } = getCard(card);
  return suit === 'frog' ? 'bird' : suit;
}

export const revealOrder = (c: Ctx, seat: Seat) => drawInto(c, orderZone(seat));
export function discardOrder(c: Ctx, seat: Seat) {
  const card = orderOf(c, seat);
  if (card !== null) discard(c, seat, card, orderZone(seat));
}

/** Law of Rootbotics 1.1: an item without any crafting pieces, for one point. */
export const canCraft = (g: Game, seat: Seat, card: CardId): boolean =>
  getCard(card).kind === 'item' && obstacle(g, seat, card) === null;
export function craftForFree(c: Ctx, seat: Seat, card: CardId) {
  const info = getCard(card);
  if (info.kind !== 'item') throw new Error(`${card} has no item`);
  c.emit({ type: 'cardCrafted', seat, card });
  takeItem(c, seat, info.item, info.points);
}
