import type { Location, MapInfo, PlayerView, Seat } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { Deed } from '../lib/lastDeed.ts';
import { usePointedAt } from '../lib/pointedAt.ts';
import type { Changes } from '../lib/recap.ts';
import { besideForest, between, CLEARING, clearingRim, LABEL_HEIGHT, type Layout } from './boardGeometry.ts';
import { PieceShape } from './PieceIcon.tsx';
import { FigureShape } from './PlayerMark.tsx';

interface Props {
  deed: Deed;
  map: MapInfo;
  view: PlayerView;
  layout: Layout;
}

/** A glow around the clearings where the last action was. It lies under them. The log says it in words. */
export function DeedPlaces({
  deed: { places, moves },
  layout,
}: Pick<Props, 'layout'> & { deed: Omit<Deed, 'seat' | 'version'> }) {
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

/** Around the clearings that a line beside the map is about. */
export function PointedPlaces({ layout }: Pick<Props, 'layout'>) {
  const places = usePointedAt((s) => s.places);
  return <DeedPlaces deed={{ places: [...places], moves: [] }} layout={layout} />;
}

/** At the start of your turn: how many pieces more or fewer there are than after your last one. */
export function ChangeTags({ changes, view, layout }: { changes: Changes } & Pick<Props, 'view' | 'layout'>) {
  const factionAt = (seat: Seat) => view.seats.find((s) => s.seat === seat)?.faction ?? '';
  return [...changes].map(([id, all]) => {
    const { x, y } = layout.at(id);
    // One row leaves the name of the clearing below in sight.
    const perRow = all.length > 4 ? Math.ceil(all.length / 2) : all.length;
    const rows = Math.ceil(all.length / perRow);
    const [width, height] = [perRow * 56 + 4, rows * 26 + 2];
    // On the lower edge of the clearing, but never off the board.
    const left = Math.min(x - CLEARING.width / 2, layout.width - width - 2);
    const low = Math.min(y + CLEARING.height / 2 - 10, layout.height - height - 3);
    const isOverName = view.clearings.some(({ id: other }) => {
      const name = layout.at(other);
      const [nameLeft, nameTop] = [
        name.x - CLEARING.width / 2,
        name.y - CLEARING.height / 2 - LABEL_HEIGHT / 2,
      ];
      return (
        nameTop > y && nameTop < low + height && nameLeft < left + width && nameLeft + LABEL_HEIGHT * 2 > left
      );
    });
    const top = isOverName ? low - (rows - 1) * 26 : low;
    return (
      <g key={id} data-changed={id} transform={`translate(${left} ${top + 14})`} pointerEvents="none">
        <rect y={-14} width={width} height={height} rx={14} fill="#1c1c1c" stroke="#fff" strokeWidth={2} />
        {all.map(({ seat, kind, name, count }, i) => (
          <g
            key={`${seat}:${name}`}
            transform={`translate(${(i % perRow) * 56 + 4} ${Math.floor(i / perRow) * 26})`}
          >
            <text x={5} dominantBaseline="central" fontSize={19} fontWeight={700} fill="#fff">
              {count < 0 ? '−' : '+'}
              {Math.abs(count)}
            </text>
            <g transform="translate(43 0)">
              {kind === 'warrior' ? (
                <>
                  <circle r={11} fill="#f8eed6" />
                  <g transform="scale(8.5)">
                    <FigureShape faction={factionAt(seat)} />
                  </g>
                </>
              ) : (
                <PieceShape {...{ kind, name }} faction={factionAt(seat)} size={22} />
              )}
            </g>
          </g>
        ))}
      </g>
    );
  });
}

/** Which way pieces went, in the colour of whoever moved them. */
export function DeedMoves({ deed: { seat, moves }, map, view, layout }: Props) {
  const faction = view.seats.find((s) => s.seat === seat)?.faction ?? '';
  const spot = (at: Location) => {
    if (at.at === 'clearing') return layout.at(at.clearing);
    const forest = map.forests.find((f) => f.id === at.forest);
    return forest && layout.forest(forest);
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
