import type { MapInfo } from '@root/engine';
import {
  forestShapes,
  type Layout,
  PATH_WIDTH,
  type Point,
  RIVER_WIDTH,
  ripples,
  riverPoints,
  type Tree,
  trees,
} from './boardGeometry.ts';

const line = (points: Point[]) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;

/** Everything on the board that never changes: forests, river and paths. */
export function Scenery({ map, layout }: { map: MapInfo; layout: Layout }) {
  const forests = forestShapes(map, layout);
  const river = riverPoints(map, layout);
  const water = line(river);
  const paths = map.paths.map(([a, b]) => {
    return { key: `${a}-${b}`, d: line([layout.at(a), layout.at(b)]) };
  });
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <g fill="var(--color-forest)">
        {forests.map((f) => (
          <path key={f.id} d={`${line(f.outline)}z`} />
        ))}
      </g>
      <path d={water} stroke="var(--color-river-edge)" strokeWidth={RIVER_WIDTH + 6} />
      <path d={water} stroke="var(--color-river)" strokeWidth={RIVER_WIDTH} />
      <path
        d={ripples(river)
          .map(({ x, y }) => `M${x - 7} ${y}q3.5-4 7 0t7 0`)
          .join('')}
        stroke="var(--color-river-light)"
        strokeWidth={2}
      />
      {paths.map(({ key, d }) => (
        <path key={key} d={d} stroke="var(--color-path-edge)" strokeWidth={PATH_WIDTH} />
      ))}
      {paths.map(({ key, d }) => (
        <path key={key} d={d} stroke="var(--color-path)" strokeWidth={PATH_WIDTH - 6} />
      ))}
      {trees(map, layout).map((t) => (
        <TreeShape key={`${t.x},${t.y}`} tree={t} />
      ))}
      <g
        fill="var(--color-ink)"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={24}
        fontWeight={700}
      >
        {forests.map((f) => (
          // biome-ignore lint/a11y/noAriaHiddenOnFocusable: SVG text can't be focused, and the text version lists forests
          <text key={f.id} x={f.at.x} y={f.at.y} opacity={0.75} aria-hidden="true">
            {f.id}
          </text>
        ))}
      </g>
    </g>
  );
}

function TreeShape({ tree: { x, y, size, kind } }: { tree: Tree }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`}>
      <path d="M-1.6 5h3.2v7h-3.2z" fill="var(--color-trunk)" />
      {kind === 'pine' ? (
        <>
          <path d="M0-15l8 13h-4l6 9h-20l6-9h-4z" fill="var(--color-tree)" />
          <path d="M0-15l8 13h-4l6 9h-10z" fill="var(--color-tree-shade)" />
        </>
      ) : (
        <>
          <circle cy={-3} r={9.5} fill="var(--color-tree)" />
          <path d="M0-12.5a9.5 9.5 0 0 1 0 19z" fill="var(--color-tree-shade)" />
        </>
      )}
    </g>
  );
}
