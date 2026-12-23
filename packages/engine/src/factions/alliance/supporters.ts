import { getCard } from '../../content/index.ts';
import type { Param } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Json, Seat, Zone } from '../../core/types.ts';
import { discard, giveCard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { matchesClearing } from '../../rules/queries.ts';
import { basesOf } from './board.ts';

export const SUPPORTERS = 'supporters';
/** Law 8.2.3.1, without a base on the map. */
export const CAPACITY = 5;

export const stackOf = (seat: Seat): Zone => ({ zone: 'pile', seat, pile: SUPPORTERS });
export const supportersOf = (g: Game, seat: Seat): CardId[] => seatOf(g, seat).piles[SUPPORTERS] ?? [];
export const matchingSupporters = (g: Game, seat: Seat, at: ClearingId): CardId[] =>
  supportersOf(g, seat).filter((card) => matchesClearing(g, card, at));

export const isFull = (g: Game, seat: Seat): boolean =>
  basesOf(g, seat).length === 0 && supportersOf(g, seat).length >= CAPACITY;
/** Where a new supporter goes: to the discard pile if the stack can't hold it (Law 8.2.3.1). */
export const gainZone = (g: Game, seat: Seat): Zone =>
  isFull(g, seat) ? { zone: 'discard' } : stackOf(seat);

/** A new supporter from somebody's hand. */
export function addSupporter(c: Ctx, seat: Seat, from: Seat, card: CardId) {
  if (isFull(c, seat)) c.emit({ type: 'named', seat, name: 'No room for more supporters' });
  giveCard(c, from, card, gainZone(c, seat));
}

/**
 * How to spend supporters that match a clearing, or null if there are too few. The player chooses which with `param`.
 * Without a choice, `spending` names them, for the end of a label.
 */
export function payment(
  g: Game,
  seat: Seat,
  at: ClearingId,
  count: number,
): { spending: string; spends?: CardId[]; param?: Param } | null {
  const cards = matchingSupporters(g, seat, at);
  if (cards.length < count) return null;
  if (cards.length > count) return { spending: '', param: { type: 'subset', size: count, of: cards } };
  return { spending: ` with ${cards.map((card) => getCard(card).name).join(' and ')}`, spends: cards };
}
/** Carry out what `payment` offered. */
export function spendSupporters(c: Ctx, seat: Seat, at: ClearingId, param: Json | undefined) {
  const cards = (param as CardId[] | undefined) ?? matchingSupporters(c, seat, at);
  for (const card of cards) discard(c, seat, card, stackOf(seat));
}
