import type { Option } from '../core/decisions.ts';
import type { Ctx, Game, Self } from '../core/module.ts';
import type { CardId, Seat } from '../core/types.ts';
import { discard, takeFromPlay } from '../kit.ts';

export function cardOf({ card }: Self): CardId {
  if (card === null) throw new Error('this effect belongs to no card');
  return card;
}

/** For an effect that costs the card itself. Carry it out with `discardSelf`. */
export const discardOption = (self: Self, label: string): Option => ({
  id: 'use',
  action: 'use',
  label,
  card: cardOf(self),
});
export const discardSelf = (c: Ctx, self: Self) =>
  discard(c, self.seat, cardOf(self), { zone: 'play', seat: self.seat });

export const returnSelf = (c: Ctx, self: Self) => takeFromPlay(c, self.seat, cardOf(self));

/** One option per player. The label is read with the player's name after it. */
export const seatOptions = (seats: Seat[], label: string): Option[] =>
  seats.map((target) => ({ id: `${target}`, action: 'use', label, target }));
export function targetOf(o: Option): Seat {
  if (o.target === undefined) throw new Error(`${o.id} is not about a player`);
  return o.target;
}

/** Whether a card can be drawn. An empty deck is refilled at once (Law 2.1), so then there is no discard pile either. */
export const canDraw = (g: Game): boolean => g.s.deck.length > 0;
