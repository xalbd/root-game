import type { ClearingId, Location, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { undoneVersions } from './log.ts';

/** Where the last action on the map was, for someone who looked away. A battle counts as one, with all its answers. */
export interface Deed {
  seat: Seat;
  /** Clearings where something was placed, removed, fought over or used to craft. */
  places: ClearingId[];
  moves: { from: Location; to: Location }[];
}

type Step = { seat: Seat; events: PublicEvent[] };

export function lastDeed(log: PublicLogEntry[]): Deed | null {
  const undone = undoneVersions(log);
  const steps = log.flatMap((e): Step[] => (e.type === 'step' && !undone.has(e.version) ? turnsIn(e) : []));
  const last = steps.findLastIndex(({ events }) => isOnMap(deedOf(events)));
  const step = steps[last];
  if (!step) return null;
  const first = battleStart(steps, last);
  const { seat } = steps[first] ?? step;
  return { seat, ...deedOf(steps.slice(first, last + 1).flatMap((s) => s.events)) };
}

/** What the end of a turn sets off belongs to the next player. */
function turnsIn({ seat, events }: Step): Step[] {
  const next = events.findIndex((e) => e.type === 'turnStarted');
  const started = events[next];
  if (started?.type !== 'turnStarted') return [{ seat, events }];
  return [
    { seat, events: events.slice(0, next) },
    { seat: started.seat, events: events.slice(next) },
  ];
}

/** Where the battle began that was still going on before this step, or the step itself. */
function battleStart(steps: Step[], at: number): number {
  const has = (type: PublicEvent['type']) => (s: Step) => s.events.some((e) => e.type === type);
  const before = steps.slice(0, at);
  const start = before.findLastIndex(has('battleStarted'));
  return start > before.findLastIndex(has('battleEnded')) ? start : at;
}

function deedOf(events: PublicEvent[]): Omit<Deed, 'seat'> {
  const places = events.flatMap((e) => {
    switch (e.type) {
      case 'piecesPlaced':
      case 'battleStarted':
      case 'ruinRemoved':
        return [e.at];
      case 'piecesRemoved':
        return e.pieces.map((p) => p.at);
      case 'craftersActivated':
        return e.at ?? [];
      default:
        return [];
    }
  });
  const moves = events.flatMap((e) => (e.type === 'piecesMoved' ? [{ from: e.from, to: e.to }] : []));
  return { places: [...new Set(places)], moves };
}

const isOnMap = ({ places, moves }: Omit<Deed, 'seat'>) => places.length + moves.length > 0;
