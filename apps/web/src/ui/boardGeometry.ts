import type { ClearingId, MapInfo, Seat } from '@root/engine';

export interface Point {
  x: number;
  y: number;
}
export const CLEARING_RADIUS = 86;
const MARGIN = { x: 116, y: 118 };

/** Each seat has a fixed spot in every clearing, so pieces never shuffle around when others come and go. */
const SPOTS: Point[] = [
  { x: -33, y: -27 },
  { x: 33, y: -27 },
  { x: -33, y: 31 },
  { x: 33, y: 31 },
];
export const spotFor = (seat: Seat): Point => SPOTS[seat % SPOTS.length] as Point;

export function viewBox({ clearings }: MapInfo): string {
  const xs = clearings.map((c) => c.x);
  const ys = clearings.map((c) => c.y);
  const [left, top] = [Math.min(...xs) - MARGIN.x, Math.min(...ys) - MARGIN.y];
  return [left, top, Math.max(...xs) + MARGIN.x - left, Math.max(...ys) + MARGIN.y - top].join(' ');
}

export function pointOf(map: MapInfo, id: ClearingId): Point {
  const c = map.clearings.find((x) => x.id === id);
  if (!c) throw new Error(`no clearing ${id} on this map`);
  return c;
}

/** From the rim of one clearing to the rim of the other. */
export function between(a: Point, b: Point, gap = CLEARING_RADIUS + 6): [Point, Point] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [dx, dy] = [((b.x - a.x) / length) * gap, ((b.y - a.y) / length) * gap];
  return [
    { x: a.x + dx, y: a.y + dy },
    { x: b.x - dx, y: b.y - dy },
  ];
}

function distanceToPath(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Decoration only: trees wherever there is room, in the same places every time. */
export function trees(map: MapInfo): Point[] {
  const [x0 = 0, y0 = 0, w = 0, h = 0] = viewBox(map).split(' ').map(Number);
  const found: Point[] = [];
  for (let row = 0; row * 42 < h; row++) {
    for (let col = 0; col * 48 < w; col++) {
      const wobble = ((row * 7 + col * 13) % 5) * 4 - 8;
      const p = { x: x0 + 20 + col * 48 + (row % 2) * 24, y: y0 + 24 + row * 42 + wobble };
      const clear =
        map.clearings.every((c) => Math.hypot(p.x - c.x, p.y - c.y) > CLEARING_RADIUS + 38) &&
        map.paths.every(([a, b]) => distanceToPath(p, pointOf(map, a), pointOf(map, b)) > 34);
      if (clear) found.push(p);
    }
  }
  return found;
}
