import type { FactionEvent } from '../../core/events.ts';
import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import type { Service } from './board.ts';

export type Own = {
  /** Where the service markers are. Null before setup. */
  costs: Record<Service, number | null>;
  /** What was bought last that lasts until the end of the turn (Law 11.2.7.2, 11.2.7.3), and in which turn. */
  hired: { by: Seat; turn: number; services: Service[] } | null;
};
export type RiverfolkEvent =
  | { type: 'costSet'; service: Service; cost: number }
  | { type: 'serviceBought'; service: Service; by: Seat; cost: number; turn: number };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;

export function evolve(own: Own, e: RiverfolkEvent): void {
  switch (e.type) {
    case 'costSet':
      own.costs[e.service] = e.cost;
      return;
    case 'serviceBought': {
      const before = own.hired?.turn === e.turn ? own.hired.services : [];
      own.hired = { by: e.by, turn: e.turn, services: [...before, e.service] };
      return;
    }
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
/** The faction board lies open. */
export function redact(e: RiverfolkEvent): FactionEvent {
  switch (e.type) {
    case 'costSet':
    case 'serviceBought':
      return e;
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}

/** Who has this service now, or null. It ends with their turn. */
export function hirerOf(g: Game, seat: Seat, service: Service): Seat | null {
  const { hired } = ownOf(g, seat);
  return hired?.turn === g.s.turn.number && hired.services.includes(service) ? hired.by : null;
}
