import type { FactionId, PublicEvent, Seat } from '@root/engine';
import { isDiscarded } from './discards.ts';

/** Players whom something was done to: they lost, were given or were shown something, or were attacked. */
export function touchedBy(
  e: PublicEvent,
  actor: Seat | null,
  faction: (seat: Seat) => FactionId = () => '',
): Seat[] {
  if (isDiscarded(e, faction)) return [];
  return [...new Set(seatsIn(e))].filter((seat) => seat !== actor);
}

function seatsIn(e: PublicEvent): Seat[] {
  switch (e.type) {
    case 'piecesRemoved':
    case 'piecesMoved':
      return e.pieces.map((p) => p.seat);
    case 'cardMoved':
    case 'itemMoved':
      // What you play or discard is your own doing, also in the turn of another. What you get then is not.
      if (!('seat' in e.to)) return [];
      return 'seat' in e.from && e.from.seat !== e.to.seat ? [e.from.seat, e.to.seat] : [e.to.seat];
    case 'itemsChanged':
      return e.damaged ? [e.seat] : [];
    case 'battleStarted':
      return [e.defender];
    case 'handShown':
      return [e.seat, e.to];
    case 'scored':
      return [e.seat];
    default:
      return [];
  }
}
