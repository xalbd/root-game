import type { MapInfo } from '@root/engine';
import { useShallow } from 'zustand/react/shallow';
import { isFromMap, isPlace } from '../lib/aim.ts';
import { clearingOfThing } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { besideForest, between, type Layout, type Point } from './boardGeometry.ts';

const HEAD = { length: 26, width: 21 };
const SHAFT = 8;
/** Shorter than this, the number goes to its tail, so that the head stays in sight. */
const LONG = 84;

/** From an army or pawn that was picked up to every place where it can go. */
export function MoveArrows({ map, layout }: { map: MapInfo; layout: Layout }) {
  const { from, spots, aim, amount } = useHeld(
    useShallow(({ held }) => ({
      from: held && !held.returning && isFromMap(held) ? held.grab.from : null,
      spots: held?.spots,
      aim: held?.aim ?? null,
      amount: held?.amount?.value,
    })),
  );
  if (from === null || !spots) return null;
  const places = [...spots].filter((spot) => isPlace(spot) && spot !== from);
  // The one pointed at lies over the others.
  return places
    .toSorted((a, b) => Number(a === aim) - Number(b === aim))
    .map((spot) => {
      const line = ends(from, spot, map, layout);
      if (!line) return null;
      const [a, b] = line;
      const isAim = spot === aim;
      return <MoveArrow key={spot} {...{ spot, a, b, isAim }} amount={isAim ? amount : undefined} />;
    });
}

/** Around the pawn in a forest, or the letter of one. */
const FOREST_ROOM = 30;
/** Slipping follows no path, so a longer arrow would only run across other clearings. */
const SLIP = 74;

/** Null if they are so close that an arrow would cover the pawn. */
function ends(from: string, to: string, map: MapInfo, layout: Layout): [Point, Point] | null {
  const at = (place: string) => {
    const clearing = clearingOfThing(place);
    if (clearing) return { at: layout.at(clearing), isForest: false };
    const forest = map.forests.find((f) => place === `forest:${f.id}`);
    if (!forest) throw new Error(`no ${place} on this map`);
    return { at: layout.forest(forest), isForest: true };
  };
  const [a, b] = [at(from), at(to)];
  if (!a.isForest && !b.isForest) return between(a.at, b.at);
  const start = a.isForest ? a.at : besideForest(b.at, a.at)[1];
  const end = b.isForest ? b.at : besideForest(a.at, b.at)[1];
  const whole = Math.hypot(end.x - start.x, end.y - start.y);
  const last = whole - (b.isForest ? FOREST_ROOM : 0);
  const first = Math.max(a.isForest ? FOREST_ROOM : 0, last - SLIP);
  if (last - first < HEAD.length + 6) return null;
  const point = (t: number) => ({
    x: start.x + ((end.x - start.x) * t) / whole,
    y: start.y + ((end.y - start.y) * t) / whole,
  });
  return [point(first), point(last)];
}

function MoveArrow({
  spot,
  a,
  b,
  isAim,
  amount,
}: {
  spot: string;
  a: Point;
  b: Point;
  isAim: boolean;
  amount: number | undefined;
}) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const neck = length - HEAD.length;
  const shape = `M0 ${-SHAFT}H${neck}V${-HEAD.width}L${length} 0L${neck} ${HEAD.width}V${SHAFT}H0z`;
  const middle = length < LONG ? 0 : neck / 2;
  return (
    // The place itself is the button. This only makes it larger.
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus
    <g
      data-arrow=""
      data-drop={spot}
      data-aim={isAim || undefined}
      aria-hidden="true"
      className="cursor-pointer"
      transform={`translate(${a.x} ${a.y}) rotate(${angle})`}
      strokeLinejoin="round"
    >
      <path d={`M0 0H${length}`} stroke="transparent" strokeWidth={46} />
      <path
        d={shape}
        fill={isAim ? '#1c1c1c' : 'var(--color-can)'}
        stroke="#fff"
        strokeWidth={8}
        paintOrder="stroke"
      />
      {amount !== undefined && (
        <g transform={`translate(${middle} 0) rotate(${-angle})`}>
          <circle r={19} fill="#1c1c1c" stroke="#fff" strokeWidth={3.5} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={23} fontWeight={700} fill="#fff">
            {amount}
          </text>
        </g>
      )}
    </g>
  );
}
