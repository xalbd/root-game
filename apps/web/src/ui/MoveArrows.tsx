import type { MapInfo } from '@root/engine';
import { useShallow } from 'zustand/react/shallow';
import { isFromMap, isPlace } from '../lib/aim.ts';
import { isChampion } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import type { Layout } from './boardGeometry.ts';
import { arrowEnds, MapArrow } from './MapArrow.tsx';

/** From an army or pawn that was picked up to every place where it can go. */
export function MoveArrows({ map, layout }: { map: MapInfo; layout: Layout }) {
  const { from, spots, aim, amount } = useHeld(
    useShallow(({ held }) => ({
      from: held && !held.returning && isFromMap(held) ? held.grab.from : null,
      spots: held?.spots,
      aim: held?.aim ?? null,
      // All who go, with whoever leads them, as in the numbers on the map.
      amount: held?.amount?.isChosen && held.amount.value + (isChampion(held.grab.thing) ? 1 : 0),
    })),
  );
  if (from === null || !spots) return null;
  const places = [...spots].filter((spot) => isPlace(spot) && spot !== from);
  // Easier to hit, but the letters of forests lie close to the paths.
  const reach = places.some((spot) => spot.startsWith('forest:')) ? 0 : 46;
  // The one pointed at lies over the others.
  return places
    .toSorted((a, b) => Number(a === aim) - Number(b === aim))
    .map((spot) => {
      const ends = arrowEnds(from, spot, map, layout);
      if (!ends) return null;
      const isAim = spot === aim;
      return (
        // The place itself is the button. This only makes it larger.
        // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus
        <g
          key={spot}
          data-arrow=""
          data-drop={spot}
          data-aim={isAim || undefined}
          aria-hidden="true"
          className="cursor-pointer"
        >
          <MapArrow
            ends={ends}
            fill={isAim ? '#1c1c1c' : 'var(--color-can)'}
            amount={(isAim && amount) || undefined}
            reach={reach}
          />
        </g>
      );
    });
}
