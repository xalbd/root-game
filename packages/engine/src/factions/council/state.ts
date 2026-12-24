import type { FactionEvent } from '../../core/events.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Zone } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { inClearing } from '../../rules/pieces.ts';
import { CLOSED, GOVERNING, isGoverning } from './board.ts';

/** Cards shown in Birdsong (Law 17.4). They come back in Evening. */
export const REVEALED = 'revealed';
export const revealedZone = (seat: Seat): Zone => ({ zone: 'pile', seat, pile: REVEALED });
export const revealedOf = (g: Game, seat: Seat): CardId[] => seatOf(g, seat).piles[REVEALED] ?? [];

/** Everything about them lies on the table. */
export type Own = Record<string, never>;
export type CouncilEvent =
  | { type: 'entreated'; by: Seat; at: ClearingId }
  /** The die of Law 17.6.1.3, and how many warriors go. */
  | { type: 'empowered'; at: ClearingId; die: number; removed: number };

export function evolve(_own: Own, e: CouncilEvent): void {
  if (e.type !== 'entreated' && e.type !== 'empowered') throw new Error('unknown event');
}
export function redact(e: CouncilEvent): FactionEvent {
  switch (e.type) {
    case 'entreated':
      return { type: e.type, by: e.by, at: e.at };
    case 'empowered':
      return { type: e.type, at: e.at, die: e.die, removed: e.removed };
    default:
      throw new Error('this event has no visibility rule');
  }
}
export const say = (c: Ctx, seat: Seat, event: CouncilEvent) => c.emit({ type: 'faction', seat, event });

/** Turn an assembly to one of its sides, if it isn't there yet (Law 17.2.2). */
export function turn(c: Ctx, seat: Seat, at: ClearingId, to: typeof CLOSED | typeof GOVERNING, by = seat) {
  if (isGoverning(c, seat, at) === (to === GOVERNING)) return;
  const from = to === GOVERNING ? CLOSED : GOVERNING;
  c.emit({ type: 'tokenTurned', seat, at: inClearing(at), from, to, ...(by !== seat && { by }) });
}
