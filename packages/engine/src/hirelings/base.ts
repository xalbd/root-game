import type { Game, HirelingModule, Self } from '../core/module.ts';
import type { ClearingId, Json, PieceKind, Seat } from '../core/types.ts';
import { clearingsOf, controllerIn, hasPawnAt, isPresent, warriorsAt } from '../rules/queries.ts';

type Base = Partial<HirelingModule> & {
  id: string;
  pieces?: Record<string, { kind: PieceKind; count: number }>;
};

/** A hireling with everything it doesn't need left out (Law 22). */
export const hireling = (m: Base): HirelingModule => ({
  setupOrder: '',
  pieces: {},
  initial: () => null,
  phases: {},
  frames: {},
  crafters: () => [],
  evolve() {
    throw new Error('it has no events');
  },
  redact() {
    throw new Error('it has no events');
  },
  summary: () => null,
  ...m,
});

export const warriors = (count: number) => ({ warrior: { kind: 'warrior' as const, count } });
export const pawn = { pawn: { kind: 'pawn' as const, count: 1 } };

/** Clearings with its warriors. */
export const placesWith = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => warriorsAt(g, at, seat) > 0);
/** Clearings with faction pieces of whoever controls it. */
export const atController = (g: Game, seat: Seat): ClearingId[] => {
  const by = controllerIn(g, seat);
  return by === null ? [] : clearingsOf(g).filter((at) => isPresent(g, at, by));
};
export const whereIs = (g: Game, seat: Seat): ClearingId | undefined =>
  clearingsOf(g).find((at) => hasPawnAt(g, at, seat));

/** In the hooks of `controls`: the hireling itself. */
export function ownSeat({ hireling: own }: Self): Seat {
  if (!own) throw new Error('nobody controls this');
  return own.seat;
}
/** A choice that a frame goes on with. */
export const start = (id: string, label: string) => ({ id, action: id, label });
export const dataOf = <T extends Json>(f: { data: Json }) => f.data as T;
