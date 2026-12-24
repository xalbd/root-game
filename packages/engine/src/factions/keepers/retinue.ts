import { getCard } from '../../content/index.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, CardSuit, ClearingId, Seat } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { suitsOf } from '../../rules/queries.ts';
import type { Slot } from './board.ts';
import { cardsIn, ownOf, say, slotZone } from './state.ts';

/** One card in the Retinue. A Faithful Retainer has no `card`, since it isn't part of the deck (Law 15.3.5). */
export type Helper = { card: CardId | null; suit: CardSuit };
export const helperOf = (card: CardId | null): Helper => ({ card, suit: card ? getCard(card).suit : 'bird' });
export const nameOf = ({ card }: Helper): string => (card ? getCard(card).name : 'Faithful Retainer');

/** Those in this column that haven't acted this turn. */
export function helpersLeft(g: Game, seat: Seat, slot: Slot): Helper[] {
  const { retainers, acted } = ownOf(g, seat);
  const isNow = acted.turn === g.s.turn.number && acted.slot === slot;
  const loyal = retainers[slot] - (isNow ? acted.retainers : 0);
  const cards = cardsIn(g, seat, slot).filter((card) => !isNow || !acted.cards.includes(card));
  return [...Array.from({ length: loyal }, () => null), ...cards].map(helperOf);
}
/**
 * Cards of one suit do the same, so only one of them is offered. Those that might be discarded differ if they are a
 * Faithful Retainer, which never comes back, or a dominance card, which others can take.
 */
export function choicesOf(helpers: Helper[], isAtRisk: boolean): Helper[] {
  const kind = ({ card, suit }: Helper) =>
    isAtRisk ? [suit, card === null, card !== null && getCard(card).kind === 'dominance'].join() : suit;
  return [...Map.groupBy(helpers, kind).values()].flatMap(([first]) => first ?? []);
}
export const allows = (g: Game, { suit }: Helper, at: ClearingId): boolean =>
  suit === 'bird' || suitsOf(g, at).includes(suit);

/** Law 15.5.2.2.2 and 15.5.2.3.3. */
export function dismiss(c: Ctx, seat: Seat, slot: Slot, card: CardId | null) {
  if (card) discard(c, seat, card, slotZone(seat, slot));
  else say(c, seat, { type: 'retainerMoved', from: slot, to: null });
}
