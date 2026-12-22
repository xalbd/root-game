import type { Location, MapInfo, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { Deed } from '../lib/lastDeed.ts';
import { besideForest, between, clearingRim, type Layout } from './boardGeometry.ts';

interface Props {
  deed: Deed;
  map: MapInfo;
  view: PlayerView;
  layout: Layout;
}

/** A glow around the clearings where the last action was. It lies under them. The log says it in words. */
export function DeedPlaces({ deed: { places, moves }, layout }: Pick<Props, 'deed' | 'layout'>) {
  const reached = moves.flatMap(({ to }) => (to.at === 'clearing' ? [to.clearing] : []));
  return [...new Set([...places, ...reached])].map((id) => {
    const { x, y } = layout.at(id);
    return (
      <path
        key={id}
        data-deed={id}
        d={clearingRim(id, 9)}
        transform={`translate(${x} ${y})`}
        className="deed-place"
      />
    );
  });
}

/** Which way pieces went, in the colour of whoever moved them. */
export function DeedMoves({ deed: { seat, moves }, map, view, layout }: Props) {
  const faction = view.seats.find((s) => s.seat === seat)?.faction ?? '';
  const spot = (at: Location) => {
    if (at.at === 'clearing') return layout.at(at.clearing);
    const forest = map.forests.find((f) => f.id === at.forest);
    return forest && layout.place(forest);
  };
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus
    <g aria-hidden="true" pointerEvents="none" color={`var(--color-player-${factionUi(faction).color})`}>
      {moves.map(({ from, to }) => {
        const [start, end] = [spot(from), spot(to)];
        if (!start || !end) return null;
        const [a, b] =
          from.at === 'forest' && to.at === 'clearing'
            ? besideForest(start, end)
            : from.at === 'clearing' && to.at === 'forest'
              ? besideForest(end, start).toReversed()
              : between(start, end);
        if (!a || !b) return null;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        // With the head alone there is nothing to point with, and the glow says where.
        if (length < 24) return null;
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        return (
          <path
            key={`${JSON.stringify(from)} ${JSON.stringify(to)}`}
            d={`M0-4H${length - 20}v-9L${length} 0L${length - 20} 13v-9H0z`}
            transform={`translate(${a.x} ${a.y}) rotate(${angle})`}
            fill="currentColor"
            stroke="#fff"
            strokeWidth={3}
            strokeLinejoin="round"
          />
        );
      })}
    </g>
  );
}
