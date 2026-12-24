import type { FactionEvent } from '../../core/events.ts';
import type { Game } from '../../core/module.ts';
import type { CardId, Seat, Zone } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { CROWNS_PER_RANK, MINISTERS, type Minister, type Rank } from './board.ts';

/** Cards shown this turn (Law 12.5). They come back in Evening, except birds. */
export const REVEALED = 'revealed';
export const revealedBy = (g: Game, seat: Seat): CardId[] => seatOf(g, seat).piles[REVEALED] ?? [];
export const revealedZone = (seat: Seat): Zone => ({ zone: 'pile', seat, pile: REVEALED });

/** `lost` counts the crowns that are out of the game (Law 12.2.3). */
export type Own = { swayed: Minister[]; lost: Record<Rank, number> };
export type DuchyEvent =
  | { type: 'swayed'; minister: Minister }
  /** The minister goes back to the pile, and their crown leaves the game. */
  | { type: 'ministerLost'; minister: Minister };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
export const rankOf = (minister: Minister): Rank => MINISTERS[minister].rank;
export const isSwayed = (g: Game, seat: Seat, minister: Minister): boolean =>
  ownOf(g, seat).swayed.includes(minister);
/** Still on the faction board. */
export const crownsLeft = ({ swayed, lost }: Own, rank: Rank): number =>
  CROWNS_PER_RANK - lost[rank] - swayed.filter((x) => rankOf(x) === rank).length;

export function evolve(own: Own, e: DuchyEvent): void {
  switch (e.type) {
    case 'swayed':
      own.swayed.push(e.minister);
      return;
    case 'ministerLost':
      own.swayed = own.swayed.filter((x) => x !== e.minister);
      own.lost[rankOf(e.minister)]++;
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
export function redact(e: DuchyEvent): FactionEvent {
  switch (e.type) {
    case 'swayed':
    case 'ministerLost':
      return { type: e.type, minister: e.minister };
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
