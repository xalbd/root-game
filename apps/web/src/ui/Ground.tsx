import type { MapInfo } from '@root/engine';
import { clearingRim, type Layout, line, PATH_WIDTH, type Point, pebbles } from './boardGeometry.ts';
import { Crag } from './Scenery.tsx';

/* What only some maps have on the ground (Law 25). */

interface Props {
  map: MapInfo;
  layout: Layout;
}

/** Clearings of the Marsh under water (Law 25.5.2). What is still a path leads across them. */
export function Floods({ map, layout }: Props) {
  if (!map.bends || !map.closed) return null;
  return Object.keys(map.bends).map((id) => {
    const { x, y } = layout.at(id);
    return (
      <g key={id} data-flood={id} transform={`translate(${x} ${y})`}>
        <path d={clearingRim(id, 3)} fill="var(--color-river-edge)" />
        <path d={clearingRim(id)} fill="var(--color-river)" />
        <path
          d="M-70-38h34M-20-52h22M38-44h30M-62 34h26M-8 52h36M46 30h24M-74 2h18M54-6h20"
          stroke="var(--color-river-light)"
          strokeWidth={2}
        />
        {REEDS.map(([left, top]) => (
          <path
            key={left}
            d="M-6 6Q-8-6-10-14M-1 6Q-1-8 0-20M5 6Q7-4 11-12"
            transform={`translate(${left} ${top})`}
            stroke="var(--color-forest-edge)"
            strokeWidth={2.4}
          />
        ))}
      </g>
    );
  });
}
const REEDS = [
  [-58, -18],
  [30, -20],
  [-30, 40],
  [64, 50],
] as const;

/** Closed by rocks on the Mountain (Law 25.4.2), or flooded in the Marsh (25.5.2.1). They still divide forests. What opens one
 * is in `PathMarkers.tsx`. */
export function ClosedPaths({ map, layout }: Props) {
  const isFlooded = map.bends !== undefined;
  return map.closed?.map(([a, b]) => {
    const [p, q] = [layout.at(a), layout.at(b)];
    const at = (t: number): Point => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    const d = line([p, q]);
    return (
      <g key={`${a}-${b}`} data-closed={`${a}-${b}`}>
        <path
          d={d}
          stroke={isFlooded ? 'var(--color-river-edge)' : 'var(--color-pine-ink)'}
          strokeWidth={PATH_WIDTH + 1}
        />
        <path
          d={d}
          stroke={isFlooded ? 'var(--color-river)' : 'var(--color-crag-shade)'}
          strokeWidth={PATH_WIDTH - 3}
        />
        <path
          d={pebbles(p, q)
            .filter((_, i) => i % 3 === 0)
            .map((s) => `M${s.x.toFixed(1)} ${s.y.toFixed(1)}h.1`)
            .join('')}
          stroke={isFlooded ? 'var(--color-river-light)' : 'var(--color-crag)'}
          strokeWidth={4.5}
        />
        {!isFlooded &&
          [
            { t: 0.42, size: 0.55 },
            { t: 0.58, size: 0.6 },
            { t: 0.5, size: 0.75 },
          ].map(({ t, size }) => <Crag key={t} {...at(t)} y={at(t).y + 6} size={size} />)}
      </g>
    );
  });
}

/** Of the Gorge: the dam, which one path leads over, and the bridge over two others (Law 25.6). */
export function Bridges({ map: { bends, paths }, layout }: Props) {
  if (!bends?.dam || !bends.bridge) return null;
  const [five, dam, bridge, eight] = ['c5', 'dam', 'bridge', 'c8'].map(layout.at) as [
    Point,
    Point,
    Point,
    Point,
  ];
  const under = paths
    .filter((path) => path.includes('c8') && !path.includes('c4'))
    .map(([, other]) => layout.at(other));
  return (
    <>
      <Planks at={dam} along={five} length={76} width={40} />
      {under.map((to) => {
        const end = layout.at(to.x < bridge.x ? 'c7' : 'c9');
        return <Planks key={to.x} at={crossing(eight, to, bridge, end)} along={end} length={58} width={30} />;
      })}
    </>
  );
}
/** Where the line from `a` to `b` meets the one from `c` to `d`. */
function crossing(a: Point, b: Point, c: Point, d: Point): Point {
  const [r, s] = [
    { x: b.x - a.x, y: b.y - a.y },
    { x: d.x - c.x, y: d.y - c.y },
  ];
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / (r.x * s.y - r.y * s.x);
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}

/** A wooden deck with a rail at each side. */
function Planks({ at, along, length, width }: { at: Point; along: Point; length: number; width: number }) {
  const angle = (Math.atan2(along.y - at.y, along.x - at.x) * 180) / Math.PI;
  const [x, y] = [length / 2, width / 2];
  const planks = Array.from({ length: Math.floor(length / 9) }, (_, i) => (i + 0.5) * 9 - x);
  return (
    <g
      transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
      stroke="#3d2a17"
      strokeWidth={1.6}
    >
      <path d={`M${-x} ${-y}H${x}V${y}H${-x}z`} fill="#b98a55" />
      <path d={planks.map((left) => `M${left} ${-y}V${y}`).join('')} />
      <path d={`M${-x - 4} ${-y}H${x + 4}M${-x - 4} ${y}H${x + 4}`} strokeWidth={6} />
      <path d={`M${-x - 3} ${-y}H${x + 3}M${-x - 3} ${y}H${x + 3}`} stroke="#94683a" strokeWidth={3} />
    </g>
  );
}
