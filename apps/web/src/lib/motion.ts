import type {
  CardId,
  ClearingId,
  ItemPiece,
  ItemZone,
  Location,
  PublicEvent,
  Seat,
  Zone,
} from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';

/*
 * What to show happening on the table, from the log. The server has already taken out of it what this viewer may not know,
 * so watching the table tells nobody more than reading the log.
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
      return e.pieces.map((p) => ({ ...p, name: p.name ?? p.kind, type: 'move', from: e.from, to: e.to }));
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
  return eventsSince(log, seen)
    .map(motionsOf)
    .filter((list) => list.length > 0);
}

export interface CardMotion {
  /** Null for a card that this viewer sees only the back of. */
  card: CardId | null;
  from: Zone;
  to: Zone;
}
export interface ItemMotion {
  item: ItemPiece;
  from: ItemZone;
  to: ItemZone;
}
/** The same for cards and items, which go from one part of the table to another. */
export const flightsSince = (log: PublicLogEntry[], seen: number): (CardMotion | ItemMotion)[] =>
  eventsSince(log, seen).flatMap((e): (CardMotion | ItemMotion)[] => {
    if (e.type === 'cardMoved') return [{ card: e.card, from: e.from, to: e.to }];
    return e.type === 'itemMoved' ? [{ item: e.item, from: e.from, to: e.to }] : [];
  });

const eventsSince = (log: PublicLogEntry[], seen: number): PublicEvent[] =>
  seen === 0 || log.length - seen > MAX_ENTRIES
    ? []
    : log.slice(seen).flatMap((entry) => ('events' in entry ? entry.events : []));
