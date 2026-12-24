import type { MapInfo } from '@root/engine';
import { clearingOfThing, clearingThing } from '../lib/choose.ts';
import { besideForest, between, CLEARING, type Layout, type Point } from './boardGeometry.ts';

const HEAD = { length: 26, width: 21 };
const SHAFT = 8;
/** Shorter than this, the number goes to its tail, so that the head stays in sight. */
const LONG = 84;

/** Around the pawn in a forest, or the letter of one. */
const FOREST_ROOM = 30;
/** Slipping follows no path, so a longer arrow would only run across other clearings. */
const SLIP = 74;
/** Where that would still cover the sign of a clearing it passes. */
const SHORT_SLIP = 46;

/** Where an arrow from one place to another begins and ends. Null if they are so close that it would cover the pawn. */
export function arrowEnds(from: string, to: string, map: MapInfo, layout: Layout): [Point, Point] | null {
  const ends = endsOf(from, to, map, layout, SLIP);
  return ends && to.startsWith('forest:') && crossesClearing(ends, [from, to], map, layout)
    ? endsOf(from, to, map, layout, SHORT_SLIP)
    : ends;
}
function endsOf(from: string, to: string, map: MapInfo, layout: Layout, slip: number): [Point, Point] | null {
  // Such as an enemy that is replaced where it stands (Law 10.4.3.2).
  if (from === to) return null;
  // No path leads off the map. What glows says it.
  if (
    [from, to].some((place) => !(layout.isOnMap(clearingOfThing(place) ?? '') || place.startsWith('forest:')))
  )
    return null;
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
  const first = Math.max(a.isForest ? FOREST_ROOM : 0, last - slip);
  if (last - first < HEAD.length + 6) return null;
  const point = (t: number) => ({
    x: start.x + ((end.x - start.x) * t) / whole,
    y: start.y + ((end.y - start.y) * t) / whole,
  });
  return [point(first), point(last)];
}

/** Whether it lies on another clearing than those, as if it came from there. Slipping past a clearing can look like that. */
export function crossesClearing(
  [a, b]: [Point, Point],
  ends: string[],
  map: MapInfo,
  layout: Layout,
): boolean {
  return map.clearings.some(({ id }) => {
    if (ends.includes(clearingThing(id))) return false;
    const { x, y } = layout.at(id);
    return [0, 0.25, 0.5, 0.75, 1].some(
      (t) =>
        Math.abs(a.x + (b.x - a.x) * t - x) < CLEARING.width / 2 &&
        Math.abs(a.y + (b.y - a.y) * t - y) < CLEARING.height / 2,
    );
  });
}

/** The one kind of arrow on the map: where something can go, where it is about to go, or where it went. */
export function MapArrow({
  ends: [a, b],
  fill,
  amount,
  reach = 0,
}: {
  ends: [Point, Point];
  fill: string;
  amount?: number | undefined;
  /** How wide it is for the pointer, if that is more than what can be seen. */
  reach?: number;
}) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const neck = length - HEAD.length;
  const middle = length < LONG ? 0 : neck / 2;
  return (
    <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`} strokeLinejoin="round">
      {reach > 0 && <path d={`M0 0H${length}`} stroke="transparent" strokeWidth={reach} />}
      <path
        d={`M0 ${-SHAFT}H${neck}V${-HEAD.width}L${length} 0L${neck} ${HEAD.width}V${SHAFT}H0z`}
        fill={fill}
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
