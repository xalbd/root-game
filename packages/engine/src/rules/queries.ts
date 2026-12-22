import { getCard, getClearing, getMap } from '../content/index.ts';
import type { CardId, ClearingId, GameState, Seat, Suit } from '../core/types.ts';

/*
 * Questions about the board that factions will be able to change. Rules must ask these, never read the board
 * directly, so that a new faction only has to change the answer.
 */

export function suitsOf(s: GameState, at: ClearingId): Suit[] {
  return [getClearing(getMap(s.setup.map), at).suit];
}

export function adjacentTo(s: GameState, at: ClearingId): ClearingId[] {
  return getMap(s.setup.map).paths.flatMap(([a, b]) => (a === at ? [b] : b === at ? [a] : []));
}

export function warriorsAt(s: GameState, at: ClearingId, seat: Seat): number {
  return s.warriors[at]?.[seat] ?? 0;
}

export function isEnemy(_s: GameState, a: Seat, b: Seat): boolean {
  return a !== b;
}

/** Law 2.5: strictly the most warriors and buildings. A tie means nobody rules. */
export function rulerOf(s: GameState, at: ClearingId): Seat | null {
  let best: Seat | null = null;
  let most = 0;
  for (let seat = 0; seat < s.seats.length; seat++) {
    const n = warriorsAt(s, at, seat);
    if (n > most) {
      most = n;
      best = seat;
    } else if (n === most) best = null;
  }
  return best;
}

/** Law 4.2.1: you must rule where you leave, where you arrive, or both. */
export function mayMove(s: GameState, seat: Seat, from: ClearingId, to: ClearingId): boolean {
  return adjacentTo(s, from).includes(to) && (rulerOf(s, from) === seat || rulerOf(s, to) === seat);
}

/** Law 2.1.1: birds stand in for any suit, never the reverse. */
export function cardMatches(s: GameState, card: CardId, at: ClearingId): boolean {
  const { suit } = getCard(card);
  return suit === 'bird' || suitsOf(s, at).includes(suit);
}

/** Law 4.3.3.1: rolled hits are limited by your own warriors in the battle. */
export function maxRolledHits(s: GameState, seat: Seat, at: ClearingId): number {
  return warriorsAt(s, at, seat);
}
