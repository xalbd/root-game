import type { MapInfo, Suit } from '@root/engine';
import {
  beside,
  clearingRim,
  forestShapes,
  grovePines,
  groves,
  type Layout,
  lakePoints,
  line,
  PATH_WIDTH,
  pebbles,
  pines,
  RIVER_WIDTH,
  rimTrees,
  riverPoints,
  rocks,
  type Tree,
  turnedTrees,
} from './boardGeometry.ts';
import { MapTitle } from './MapTitle.tsx';

/** How much wider it is than what lies in it. */
const EARTH = { path: 25, river: 21, clearing: 19 };

/** Everything on the board that never changes: forests, river and paths. */
export function Scenery({ map, layout }: { map: MapInfo; layout: Layout }) {
  const forests = forestShapes(map, layout);
  const river = riverPoints(map, layout);
  const water = line(river);
  const lake = lakePoints(map, layout);
  const shore = lake.length > 0 ? `${line(lake)}z` : undefined;
  const ways = map.paths.map(([a, b]) => line([layout.at(a), layout.at(b)])).join('');
  const crags = rocks(map, layout);
  // Those in front of one hide its foot.
  const isBesideCrags = (p: Tree) =>
    crags.every((r) => Math.abs(p.x - r.x) > 30 * r.size || p.y < r.y - 28 * r.size || p.y > r.y + 14);
  return (
    // Many shapes, so none of them is looked at when something is dragged over them.
    <g strokeLinecap="round" strokeLinejoin="round" fill="none" pointerEvents="none">
      <g fill="var(--color-forest)">
        {forests.map((f) => (
          <path key={f.id} d={`${line(f.outline)}z`} />
        ))}
      </g>
      {/* Bare earth between the woods, with a shadow at its edge: paths, banks and the surroundings of clearings. */}
      {(['var(--color-forest-edge)', 'var(--color-meadow)'] as const).map((earth, i) => (
        <g key={earth} stroke={earth} fill={earth} clipPath="url(#woods)">
          <path d={ways} strokeWidth={PATH_WIDTH + EARTH.path - 5 * i} />
          <path d={water} fill="none" strokeWidth={RIVER_WIDTH + EARTH.river - 5 * i} />
          {map.clearings.map(({ id }) => {
            const { x, y } = layout.at(id);
            return (
              <path
                key={id}
                d={clearingRim(id, EARTH.clearing - 2.5 * i)}
                stroke="none"
                transform={`translate(${x} ${y})`}
              />
            );
          })}
        </g>
      ))}
      <defs>
        <clipPath id="woods">
          {forests.map((f) => (
            <path key={f.id} d={`${line(f.outline)}z`} />
          ))}
        </clipPath>
        <g id="grove">
          <Crag x={70} y={90} size={1.1} />
          <Crag x={235} y={190} size={0.8} />
          <Pines trees={grovePines()} dark />
        </g>
      </defs>
      {groves(layout).map(({ x, y }) => (
        <use key={`${x},${y}`} href="#grove" x={x} y={y} />
      ))}
      <path d={shore} stroke="var(--color-forest-edge)" strokeWidth={22} />
      <path d={shore} stroke="var(--color-meadow)" strokeWidth={18} />
      <path d={shore} stroke="var(--color-river-edge)" strokeWidth={4} />
      <path d={water} stroke="var(--color-river-edge)" strokeWidth={RIVER_WIDTH + 4} />
      <path d={water} stroke="var(--color-river)" strokeWidth={RIVER_WIDTH} />
      <path d={shore} fill="var(--color-river)" />
      {/* Ripples along the shore. */}
      <path
        d={line(beside(lake, () => 12))}
        stroke="var(--color-river-light)"
        strokeWidth={2}
        strokeDasharray="26 34 48 22 12 60"
      />
      {/* The current, near both banks. */}
      {[
        [-8, '38 24 10 60 22 34'],
        [8, '16 48 44 20 8 30'],
        [1, '14 120 26 90'],
      ].map(([side, dashes]) => (
        <path
          key={side}
          d={line(beside(river, () => Number(side)))}
          stroke="var(--color-river-light)"
          strokeWidth={2}
          strokeDasharray={dashes}
        />
      ))}
      <Paths paths={map.paths} layout={layout} />
      {crags.map((r) => (
        <Crag key={`${r.x},${r.y}`} {...r} />
      ))}
      {pines(map, layout).map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows never change
        <Pines key={i} trees={row.filter(isBesideCrags)} dark={i % 2 === 0} />
      ))}
      {turnedTrees(map, layout).map((t) => (
        <AutumnTree key={`${t.x},${t.y}`} {...t} />
      ))}
      {rimTrees(map, layout).map((t) => (
        <AutumnTree key={`${t.x},${t.y}`} {...t} />
      ))}
      <MapTitle layout={layout} />
      <g
        className="forest-names"
        fill="var(--color-on-forest)"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={24}
        fontWeight={700}
      >
        {forests.map((f) => (
          // biome-ignore lint/a11y/noAriaHiddenOnFocusable: SVG text can't be focused, and the text version lists forests
          <text key={f.id} x={f.at.x} y={f.at.y} aria-hidden="true">
            {f.id}
          </text>
        ))}
      </g>
    </g>
  );
}

/** A rock with its light side to the left, hatched like the printed ones. */
const Crag = ({ x, y, size }: Tree) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`}>
    <path
      d="M-31 11L-27-2L-18-7L-13-19L-4-15L3-28L10-13L18-11L23 0L32 11Q0 17-31 11z"
      fill="var(--color-crag)"
      stroke="var(--color-pine-ink)"
      strokeWidth={1.8}
    />
    <path d="M3-28L10-13L18-11L23 0L32 11Q18 14 6 14L9-4z" fill="var(--color-crag-shade)" />
    <path
      d="M-18-7L-21 9M-13-19L-12 6M-4-15L-6 10M3-28L1-6M9-4L5 11M16-3L15 10M-27-2L-26 7"
      stroke="var(--color-pine-ink)"
      strokeWidth={1.3}
    />
  </g>
);

export const AutumnTree = ({ x, y, size, suit }: Tree & { suit: Suit }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`}>
    <path
      d="M-11 5a6.5 6.5 0 0 1 1-11a7.5 7.5 0 0 1 12-4a7 7 0 0 1 9 8a6 6 0 0 1-3 10a8 8 0 0 1-10 2a7.5 7.5 0 0 1-9-5z"
      fill={`var(--color-leaves-${suit})`}
      stroke="var(--color-leaves-edge)"
      strokeWidth={1.5}
    />
    <path
      d="M-6-3a4 4 0 0 1 5-3M1-1a4 4 0 0 1 5-1M-5 5a4 4 0 0 1 5-1"
      stroke="var(--color-leaves-edge)"
      strokeWidth={1.6}
    />
  </g>
);

/** A strip of bare earth with white pebbles on it. */
export function Paths({ paths, layout }: { paths: MapInfo['paths']; layout: Layout }) {
  const lines = paths.map(([a, b]) => {
    const ends = [layout.at(a), layout.at(b)] as const;
    return { key: `${a}-${b}`, d: line([...ends]), stones: pebbles(...ends) };
  });
  return (
    <>
      {lines.map(({ key, d }) => (
        <path key={key} d={d} stroke="var(--color-path-edge)" strokeWidth={PATH_WIDTH} />
      ))}
      {lines.map(({ key, d }) => (
        <path key={key} d={d} stroke="var(--color-path)" strokeWidth={PATH_WIDTH - 3} />
      ))}
      {[4.2, 5.6].map((size, i) => (
        <path
          key={size}
          d={lines
            .flatMap(({ stones }) => stones.filter((_, n) => n % 2 === i))
            .map((p) => `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h.1`)
            .join('')}
          stroke="var(--color-path-stone)"
          strokeWidth={size}
        />
      ))}
    </>
  );
}

/** Half of a pine from its top: three tiers of branches, as x and y of each corner. */
const BRANCHES = [
  [2.6, 7],
  [1.5, 6.6],
  [4.3, 14.4],
  [2.6, 14],
  [5.8, 23],
] as const;

/** A row of pines as two shapes, since there are many hundreds on the board. */
export function Pines({ trees, dark }: { trees: Tree[]; dark: boolean }) {
  const shape = (corners: (readonly [number, number])[]) =>
    trees
      .map(({ x, y, size }) => {
        const at = ([dx, dy]: readonly [number, number]) =>
          `${(x + dx * size).toFixed(1)} ${(y + (dy - 16) * size).toFixed(1)}`;
        return `M${[[0, 0] as const, ...corners].map(at).join('L')}z`;
      })
      .join('');
  const left = BRANCHES.map(([x, y]) => [-x, y] as const).toReversed();
  return (
    <>
      <path
        d={shape([...BRANCHES, ...left])}
        fill={dark ? 'var(--color-pine-dark)' : 'var(--color-pine)'}
        stroke="var(--color-pine-ink)"
        strokeWidth={1}
      />
      <path d={shape([...BRANCHES, [0, 23]])} fill="var(--color-pine-shade)" />
    </>
  );
}
