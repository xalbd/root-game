import type { ClearingId, Location, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';

/*
 * What to show happening on the map, from the log. Only what every player sees there, so watching the map tells nobody
 * more than reading the log.
 */

type Kind = 'warrior' | 'pawn' | 'building' | 'token';
interface Pieces {
  seat: Seat;
  kind: Kind;
  name: string;
  count: number;
}
export type Motion = Pieces &
  (
    | { type: 'move'; from: Location; to: Location }
    | { type: 'arrive'; at: ClearingId }
    | { type: 'leave'; at: ClearingId }
  );

function motionsOf(e: PublicEvent): Motion[] {
  switch (e.type) {
    case 'piecesMoved':
      return e.pieces.map((p) => ({ ...p, name: p.kind, type: 'move', from: e.from, to: e.to }));
    case 'piecesPlaced': {
      const { at, seat, kind, name, count } = e;
      return [{ type: 'arrive', at, seat, kind, name, count }];
    }
    case 'piecesRemoved':
      return e.pieces.map(({ at, seat, kind, name, count }) => ({
        type: 'leave',
        at,
        seat,
        kind,
        name,
        count,
      }));
    default:
      return [];
  }
}

/** More than this was missed, for example while the connection was lost. The log says what it was. */
const MAX_ENTRIES = 3;

/**
 * Everything that happened after the first `seen` entries, in order. What happens at the same moment is in one list.
 * Nothing if the game was only just opened.
 */
export function motionsSince(log: PublicLogEntry[], seen: number): Motion[][] {
  if (seen === 0 || log.length - seen > MAX_ENTRIES) return [];
  return log
    .slice(seen)
    .flatMap((entry) => ('events' in entry ? entry.events : []))
    .map(motionsOf)
    .filter((list) => list.length > 0);
}
