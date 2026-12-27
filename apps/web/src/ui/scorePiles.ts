import type { PlayerView, SeatView } from '@root/engine';
import { isScoring } from '../lib/goal.ts';
import type { Layout } from './boardGeometry.ts';

/** The space of the score track that somebody's marker is on. */
export const spaceOf = (view: PlayerView, { score }: SeatView) =>
  Math.max(0, Math.min(view.targetScore, score));

/** Three are one pile. More would reach into the clearing above, so they are smaller and lie in pairs. */
const isPaired = (of: number) => of > 3;
const SMALL = 0.72;
/** How much higher the next one in a pile lies. The figure on the one behind it stays in sight. */
const STEP = 0.8;

/**
 * Where everyone's marker lies, in the order of `spaces`, the space each is on. The unit is the width of a marker, which is
 * at most a space: `x` from the middle of its space, `up` from the track, and its own `size`. None lies over the face of another.
 */
export function markerSpots(spaces: number[]) {
  const countAt = (space: number) => spaces.filter((s) => s === space).length;
  // Pairs are wider than a space. Whoever is right beside them makes room, and so does whoever is beside those.
  const makesRoom = (space: number, step: 1 | -1) => {
    let by = 0;
    for (let at = space - step; countAt(at) > 0; at -= step) if (isPaired(countAt(at))) by += SMALL - 0.5;
    return by * step;
  };
  return spaces.map((space, i) => {
    const n = spaces.slice(0, i).filter((s) => s === space).length;
    const x = makesRoom(space, 1) + makesRoom(space, -1);
    return isPaired(countAt(space))
      ? { n, x: x + (n % 2 ? 0.5 : -0.5) * SMALL, up: Math.floor(n / 2) * SMALL, size: SMALL }
      : { n, x, up: n * STEP, size: 1 };
  });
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
  const spots = markerSpots(spaces);
  return [...new Set(spaces)].flatMap((at) => {
    const pile = spots.filter((_, i) => spaces[i] === at);
    if (pile.length < 2) return [];
    // The track is as high as a marker, and a space about as wide.
    const middle = at + 0.5;
    return [
      {
        left: space * (middle + Math.min(...pile.map((m) => m.x - m.size / 2))),
        right: space * (middle + Math.max(...pile.map((m) => m.x + m.size / 2))),
        top: height - space * (Math.max(...pile.map((m) => m.up + m.size)) - 0.9),
      },
    ];
  });
}
