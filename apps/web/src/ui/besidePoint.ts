import type { CSSProperties } from 'react';
import type { Point } from '../lib/drag.ts';

/** The widest it can be, as `max-w-72`. Text is larger on a large screen. */
const widest = () => 18 * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

/** Beside a point on the screen, on the side with the most room. Next to the map, the list of choices stays free. */
export function besidePoint({ x, y }: Point, gap: number): CSSProperties {
  const map = document.querySelector('[data-map]')?.getBoundingClientRect();
  const isOnMap = map && x >= map.left && x <= map.right && y >= map.top && y <= map.bottom;
  const right = Math.min(innerWidth - 8, isOnMap ? map.right : innerWidth);
  const left = Math.max(8, Math.min(x + 12, right - widest()));
  return y > innerHeight * 0.6 ? { left, bottom: innerHeight - y + gap } : { left, top: y + gap };
}
