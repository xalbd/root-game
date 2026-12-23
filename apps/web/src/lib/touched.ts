import type { PublicEvent, Seat } from '@root/engine';

/** Players whom something was done to: they lost, were given or were shown something, or were attacked. */
export function touchedBy(e: PublicEvent, actor: Seat | null): Seat[] {
  // Setting up is for everyone.
  if (actor === null) return [];
  return [...new Set(seatsIn(e))].filter((seat) => seat !== actor);
}

function seatsIn(e: PublicEvent): Seat[] {
  switch (e.type) {
    case 'piecesRemoved':
    case 'piecesMoved':
      return e.pieces.map((p) => p.seat);
    case 'cardMoved':
    case 'itemMoved':
      return [e.from, e.to].flatMap((place) => ('seat' in place ? [place.seat] : []));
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
