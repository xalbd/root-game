import type { MapInfo, Suit } from '@root/engine';
import {
  forestShapes,
  grovePines,
  groves,
  type Layout,
  PATH_WIDTH,
  type Point,
  pebbles,
  pines,
  RIVER_WIDTH,
  rimTrees,
  ripples,
  riverPoints,
  type Tree,
} from './boardGeometry.ts';

const line = (points: Point[]) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;

/** Everything on the board that never changes: forests, river and paths. */
export function Scenery({ map, layout }: { map: MapInfo; layout: Layout }) {
  const forests = forestShapes(map, layout);
  const river = riverPoints(map, layout);
  const water = line(river);
  return (
    // Many shapes, so none of them is looked at when something is dragged over them.
    <g strokeLinecap="round" strokeLinejoin="round" fill="none" pointerEvents="none">
      <g fill="var(--color-forest)">
        {forests.map((f) => (
          <path key={f.id} d={`${line(f.outline)}z`} />
        ))}
      </g>
      <defs>
        <g id="grove">
          <Pines trees={grovePines()} dark />
        </g>
      </defs>
      {groves(layout).map(({ x, y }) => (
        <use key={`${x},${y}`} href="#grove" x={x} y={y} />
      ))}
      <path d={water} stroke="var(--color-river-edge)" strokeWidth={RIVER_WIDTH + 6} />
      <path d={water} stroke="var(--color-river-light)" strokeWidth={RIVER_WIDTH + 2} />
      <path d={water} stroke="var(--color-river)" strokeWidth={RIVER_WIDTH - 3} />
      <path
        d={ripples(river)
          .map(({ x, y }) => `M${x - 7} ${y}q3.5-4 7 0t7 0`)
          .join('')}
        stroke="var(--color-river-light)"
        strokeWidth={2}
      />
      <Paths paths={map.paths} layout={layout} />
      {pines(map, layout).map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows never change
        <Pines key={i} trees={row} dark={i % 2 === 0} />
      ))}
      {rimTrees(map, layout).map((t) => (
        <AutumnTree key={`${t.x},${t.y}`} {...t} />
      ))}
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
  [3.6, 7],
  [2, 6.6],
  [6, 14.4],
  [3.6, 14],
  [8, 23],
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
        strokeWidth={1.6}
      />
      <path d={shape([...BRANCHES, [0, 23]])} fill="var(--color-pine-shade)" />
    </>
  );
}
