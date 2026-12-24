import type { Param, ParamKeys } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { Json, Seat, Suit } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { inSupply } from '../../rules/queries.ts';

/** Law 11.2.4. */
export const FUNDS = 'funds';
export const PAYMENTS = 'payments';
export const COMMITTED = 'committed';
/** Warriors on the Trade Posts tracks (Law 11.5.3). */
export const TRACK: Record<Suit, string> = {
  fox: 'track-fox',
  rabbit: 'track-rabbit',
  mouse: 'track-mouse',
};
export const BOXES = [FUNDS, PAYMENTS, COMMITTED, ...Object.values(TRACK)];

/** How many warriors of each seat. */
export type Purse = Record<Seat, number>;
export const boxOf = (g: Game, seat: Seat, box: string): Purse => seatOf(g, seat).boxes?.[box] ?? {};
export const total = (purse: Purse): number => Object.values(purse).reduce((n, count) => n + count, 0);
export const fundsOf = (g: Game, seat: Seat): number => total(boxOf(g, seat, FUNDS));

/** Move warriors between boxes, or to their owners' supplies if `to` is null. */
export function keep(c: Ctx, seat: Seat, purse: Purse, from: string, to: string | null) {
  for (const [owner, count] of Object.entries(purse)) {
    if (count > 0) c.emit({ type: 'warriorsKept', seat, owner: Number(owner), count, from, to });
  }
}
/** The Riverfolk's own warriors, as many as there are (Law 1.5.4). */
export function payIn(c: Ctx, seat: Seat, count: number) {
  const n = Math.min(count, inSupply(c, seat, 'warrior'));
  if (n > 0) c.emit({ type: 'warriorsKept', seat, owner: seat, count: n, from: null, to: PAYMENTS });
}

/** The only way to take `count` from this purse, or null if whose they are is a choice. */
export function onlyWay(purse: Purse, count: number): Purse | null {
  const owners = Object.entries(purse).filter(([, n]) => n > 0);
  const [only] = owners;
  if (total(purse) <= count) return { ...purse };
  return only && owners.length === 1 ? { [only[0]]: count } : null;
}
/** What to ask if there is a choice. The answer is a `Purse`. */
export const choiceOf = (purse: Purse, count: number): Param => {
  const keys: ParamKeys = Object.fromEntries(
    Object.keys(purse).map((owner) => [owner, { type: 'warrior', seat: Number(owner) }]),
  );
  return { type: 'allocate', total: count, max: { ...purse }, keys };
};
export const chosenPurse = (param: Json | undefined): Purse => param as Purse;
