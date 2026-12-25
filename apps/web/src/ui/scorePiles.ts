import type { PlayerView, SeatView } from '@root/engine';
import { isScoring } from '../lib/goal.ts';
import type { Layout } from './boardGeometry.ts';

/** The space of the score track that somebody's marker is on. */
export const spaceOf = (view: PlayerView, { score }: SeatView) =>
  Math.max(0, Math.min(view.targetScore, score));

/** Where the marker lies that is the nth of several on one space. Everyone's face stays in sight. */
export function pileSpot(n: number, of: number) {
  // Five or six would reach into the clearing above, so they are smaller and lie in pairs.
  if (of > 4) return { right: n % 2 ? 9 : -9, up: -2 + Math.floor(n / 2) * 18, isSmall: true };
  return { right: (n % 2) * 3, up: -2 + n * (of > 3 ? 17 : 21), isSmall: false };
}

interface Pile {
  left: number;
  right: number;
  top: number;
}

/** What several markers on one space cover of the map above the track, roughly, in the coordinates of the board. */
export function pilesOnMap(view: PlayerView, { width, height }: Pick<Layout, 'width' | 'height'>): Pile[] {
  if (width < height) return []; // The board of a narrow screen has no track.
  const space = width / (view.targetScore + 1);
  const spaces = view.seats.filter(isScoring).map((seat) => spaceOf(view, seat));
  return [...new Set(spaces)].flatMap((at) => {
    const n = spaces.filter((x) => x === at).length;
    const middle = (at + 0.5) * space;
    const half = space * (n > 4 ? 0.85 : 0.7);
    // The first one is no higher than the track. A space is about as wide as a marker.
    const top = height - space * (n > 4 ? 1.6 : 0.9 * (n - 1));
    return n > 1 ? [{ left: middle - half, right: middle + half, top }] : [];
  });
}

/** The nearest place for something this wide and low on the map where no pile of markers covers it. */
export function besidePiles(piles: Pile[], left: number, width: number, bottom: number, end: number): number {
  const tall = piles.filter((p) => p.top < bottom);
  const isFree = (x: number) =>
    x >= 0 && x + width <= end && tall.every((p) => x >= p.right || x + width <= p.left);
  const free = [left, ...tall.flatMap((p) => [p.right, p.left - width])].filter(isFree);
  return free.toSorted((a, b) => Math.abs(a - left) - Math.abs(b - left))[0] ?? left;
}
