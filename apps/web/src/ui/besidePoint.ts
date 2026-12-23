import type { CSSProperties } from 'react';
import type { Point } from '../lib/drag.ts';

/** The widest it can be, as `max-w-72`. Text is larger on a large screen. */
const widest = () => 18 * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

const contains = (r: DOMRect, { x, y }: Point) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
const theMap = () => document.querySelector('[data-map]')?.getBoundingClientRect();

/** Beside a point on the screen, on the side with the most room. Next to the map, the list of choices stays free. */
export function besidePoint({ x, y }: Point, gap: number): CSSProperties {
  const map = theMap();
  const right = Math.min(innerWidth - 8, map && contains(map, { x, y }) ? map.right : innerWidth);
  const left = Math.max(8, Math.min(x + 12, right - widest()));
  return y > innerHeight * 0.6 ? { left, bottom: innerHeight - y + gap } : { left, top: y + gap };
}

/** Beside the whole clearing at this point, because what is asked is about the pieces there. */
export function besideClearing(point: Point, gap: number): CSSProperties {
  const map = theMap();
  const clearing = [...document.querySelectorAll<SVGElement>('[data-map] [data-drop^="clearing:"]')]
    // The pieces in it are places of their own.
    .filter((x) => !x.dataset.drop?.includes('/'))
    .map((x) => x.getBoundingClientRect())
    .find((x) => contains(x, point));
  if (!map || !clearing) return besidePoint(point, gap);
  const isLow = clearing.top + clearing.height / 2 > map.top + map.height / 2;
  const y = isLow ? { bottom: innerHeight - clearing.bottom } : { top: clearing.top };
  if (map.right - clearing.right >= widest() + gap) return { left: clearing.right + gap, ...y };
  if (clearing.left - map.left >= widest() + gap) return { right: innerWidth - clearing.left + gap, ...y };
  return besidePoint(point, gap);
}

/** Beside the map and above the player's cards, because they are what is asked about. Null for any other point. */
export function aboveCards(point: Point, gap: number): CSSProperties | null {
  const cards = document.querySelector('[data-part="cards"]')?.getBoundingClientRect();
  if (!cards || !contains(cards, point)) return null;
  const beside = (theMap()?.right ?? 0) + 2 * gap;
  return { left: Math.min(beside, innerWidth - 8 - widest()), bottom: innerHeight - cards.top + gap };
}

/** Above the player's own board, because the answer is on it. */
export function aboveBoard(point: Point, gap: number): CSSProperties {
  const board = document.querySelector('[data-own-board]')?.getBoundingClientRect();
  if (!board || !contains(board, point)) return besideClearing(point, gap);
  return { left: besidePoint(point, gap).left, bottom: innerHeight - board.top + gap };
}
