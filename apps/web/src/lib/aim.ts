import type { Amount, Held, Point } from './drag.ts';
import type { Spot } from './drop.ts';

/*
 * Where on the map something would go, and how many. While a place is aimed at, a row of numbers lies beside it
 * (ui/Destination.tsx). Both the row and the arrow to the place (ui/MoveArrows.tsx) count as the place.
 */

export type Aim = Spot | null;

const PLACE = /^(clearing|forest):[^/]+$/;
export const isPlace = (spot: string | null): spot is string => spot !== null && PLACE.test(spot);
/** Somebody's pieces in a place, to fight them there. */
export const isFoe = (spot: string): boolean => /^(clearing|forest):[^/]+\/\d+$/.test(spot);
/** Whether it was picked up on the map, and not from a hand or a board. */
export const isFromMap = ({ grab }: Pick<Held, 'grab'>) => isPlace(grab.from);

/** Whether going there is shown on the map itself, and not beside the pointer. */
export const aimsAt = (held: Pick<Held, 'grab' | 'amount'>, spot: Spot): boolean =>
  isPlace(spot) && (held.amount !== null || isFromMap(held));

/** While no number is pointed at. */
export const unpointed = (amount: Amount): Amount => ({
  ...amount,
  value: amount.set ?? amount.max,
  isChosen: amount.set !== null,
});

export function aimAt(held: Held, aim: Aim): Held {
  if (held.aim === aim) return held;
  return { ...held, aim, isDown: false, amount: held.amount && unpointed(held.amount) };
}

const at = ({ x, y }: Point, what: string) => document.elementFromPoint?.(x, y)?.closest(what) ?? null;
/** The number in the row at this point of the screen. */
export function numberAt(point: Point): number | null {
  const n = at(point, '[data-amount]')?.getAttribute('data-amount');
  return n ? Number(n) : null;
}
/** On the row, but on none of its numbers. */
export const isBesideNumbers = (point: Point) =>
  at(point, '[data-destination]') !== null && numberAt(point) === null;

const NEAR = 8;
/** Between the place and its row, or on one of them. */
export function isPointedAt(aim: Spot, { x, y }: Point): boolean {
  const all = [...document.querySelectorAll(`[data-drop="${aim}"]:not([data-arrow])`)].map((e) =>
    e.getBoundingClientRect(),
  );
  return (
    all.length > 0 &&
    x >= Math.min(...all.map((r) => r.left)) - NEAR &&
    x <= Math.max(...all.map((r) => r.right)) + NEAR &&
    y >= Math.min(...all.map((r) => r.top)) - NEAR &&
    y <= Math.max(...all.map((r) => r.bottom)) + NEAR
  );
}
