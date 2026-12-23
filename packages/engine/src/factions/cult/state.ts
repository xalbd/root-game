import type { FactionEvent } from '../../core/events.ts';
import type { Game } from '../../core/module.ts';
import type { CardId, Seat, Suit, Zone } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';

/** Law 10.2.6. */
export const LOST_SOULS = 'lostSouls';
/** Cards shown this turn (Law 10.5). They come back in Evening. */
export const REVEALED = 'revealed';
export const pileOf = (g: Game, seat: Seat, pile: string): CardId[] => seatOf(g, seat).piles[pile] ?? [];
export const zoneOf = (seat: Seat, pile: string): Zone => ({ zone: 'pile', seat, pile });

/** The outcast marker (Law 10.3.3, 10.4.1). No suit before setup. */
export type Own = { outcast: Suit | null; hated: boolean };
/** The marker was put on this suit or flipped, or stayed as it was. */
export type CultEvent = { type: 'outcast'; suit: Suit; hated: boolean };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;

export function evolve(own: Own, e: CultEvent): void {
  if (e.type !== 'outcast') throw new Error('unknown event');
  own.outcast = e.suit;
  own.hated = e.hated;
}
export function redact(e: CultEvent): FactionEvent {
  if (e.type !== 'outcast') throw new Error('this event has no visibility rule');
  return { type: e.type, suit: e.suit, hated: e.hated };
}
