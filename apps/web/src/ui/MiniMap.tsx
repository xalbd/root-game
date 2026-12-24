import type { MapInfo } from '@root/engine';
import { clearingRim, layoutFor, line, waysOf } from './boardGeometry.ts';
import { lakePoints, riverCourses } from './boardWater.ts';

/** A map at a glance: its woods, water, paths and clearings, in the colour of their suits where those are printed. */
export function MiniMap({ map, className }: { map: MapInfo; className?: string }) {
  const layout = layoutFor(map, false);
  const ways = (paths: MapInfo['paths']) =>
    paths.map(([a, b]) => line([layout.at(a), layout.at(b)])).join('');
  const lake = lakePoints(map, layout);
  return (
    <svg
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
      fill="none"
      strokeLinecap="round"
    >
      <rect width={layout.width} height={layout.height} fill="var(--color-forest)" />
      {lake.length > 0 && <path d={`${line(lake)}z`} fill="var(--color-river)" />}
      <path
        d={riverCourses(map, layout).map(line).join('')}
        stroke="var(--color-river)"
        strokeWidth={40}
        strokeLinejoin="round"
      />
      <path d={ways(waysOf(map))} stroke="var(--color-forest-edge)" strokeWidth={34} />
      <path d={ways(map.lines ?? map.paths)} stroke="var(--color-meadow)" strokeWidth={24} />
      {map.clearings.map(({ id, suit }) => {
        const { x, y } = layout.at(id);
        return (
          <path
            key={id}
            d={clearingRim(id)}
            transform={`translate(${x} ${y}) scale(.8)`}
            fill={map.dealsSuits ? 'var(--color-meadow)' : `var(--color-suit-${suit})`}
            stroke="var(--color-forest-edge)"
            strokeWidth={10}
          />
        );
      })}
    </svg>
  );
}
