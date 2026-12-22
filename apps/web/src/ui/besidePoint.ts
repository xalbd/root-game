import type { CSSProperties } from 'react';
import type { Point } from '../lib/drag.ts';

/** The widest it can be, as `max-w-72`. */
const WIDTH = 288;

/** Beside a point on the screen, on the side with the most room. */
export function besidePoint({ x, y }: Point, gap: number): CSSProperties {
  const left = Math.max(8, Math.min(x + 12, innerWidth - WIDTH - 8));
  return y > innerHeight * 0.6 ? { left, bottom: innerHeight - y + gap } : { left, top: y + gap };
}
