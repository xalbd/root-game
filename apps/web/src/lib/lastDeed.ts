import type { ClearingId, Location, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { isGoingOn, type LogGroup, undoneVersions } from './log.ts';

/** Where the last action on the map was, for someone who looked away. A battle counts as one, with all its answers. */
export interface Deed {
  seat: Seat;
  /** Of the table after it. */
  version: number;
  /** Clearings where something was placed, removed, fought over or used to craft. */
  places: ClearingId[];
  /** A pawn alone is no warrior. */
  moves: { from: Location; to: Location; warriors: number }[];
}

type Step = { seat: Seat; version: number; events: PublicEvent[] };

/** Whether this is still what the newest lines are about. If not, marking it would only mislead. */
export const isAbout = (deed: Deed, newest: LogGroup | undefined) =>
  !newest || (deed.version >= newest.version && deed.seat === newest.seat);

export function lastDeed(log: PublicLogEntry[]): Deed | null {
  const undone = undoneVersions(log);
  let turn: Seat | null = null;
  const steps = log.flatMap((e): Step[] => {
    if (!('events' in e) || undone.has(e.version)) return [];
    const before = turn;
    turn = e.events.findLast((x) => x.type === 'turnStarted')?.seat ?? turn;
    if (e.type !== 'step') return [];
    return turnsIn(e.events.some((x) => isGoingOn(x, before)) ? { ...e, seat: before ?? e.seat } : e);
  });
  const last = steps.findLastIndex(({ events }) => isOnMap(deedOf(events)));
  const step = steps[last];
  if (!step) return null;
  const first = battleStart(steps, last);
  const { seat } = steps[first] ?? step;
  return { seat, version: step.version, ...deedOf(steps.slice(first, last + 1).flatMap((s) => s.events)) };
}

/** What the end of a turn sets off belongs to the next player. */
function turnsIn({ seat, version, events }: Step): Step[] {
  const next = events.findIndex((e) => e.type === 'turnStarted');
  const started = events[next];
  if (started?.type !== 'turnStarted') return [{ seat, version, events }];
  return [
    { seat, version, events: events.slice(0, next) },
    { seat: started.seat, version, events: events.slice(next) },
  ];
}

/** Where the battle began that was still going on before this step, or the step itself. */
function battleStart(steps: Step[], at: number): number {
  const has = (type: PublicEvent['type']) => (s: Step) => s.events.some((e) => e.type === type);
  const before = steps.slice(0, at);
  const start = before.findLastIndex(has('battleStarted'));
  return start > before.findLastIndex(has('battleEnded')) ? start : at;
}

function deedOf(events: PublicEvent[]): Omit<Deed, 'seat' | 'version'> {
  const places = events.flatMap((e) => {
    switch (e.type) {
      case 'piecesPlaced':
      case 'battleStarted':
      case 'ruinRemoved':
      case 'clearingScorched':
        return [e.at];
      case 'piecesRemoved':
        // What was paid may come from all over the map. What it was for matters.
        return e.cause === 'cost' ? [] : e.pieces.map((p) => p.at);
      case 'craftersActivated':
        return e.at ?? [];
      default:
        return [];
    }
  });
  const moves = events.flatMap((e) => {
    if (e.type !== 'piecesMoved') return [];
    const warriors = e.pieces.reduce((n, p) => n + (p.kind === 'warrior' ? p.count : 0), 0);
    return [{ from: e.from, to: e.to, warriors }];
  });
  return { places: [...new Set(places)], moves };
}

const isOnMap = ({ places, moves }: Omit<Deed, 'seat' | 'version'>) => places.length + moves.length > 0;
