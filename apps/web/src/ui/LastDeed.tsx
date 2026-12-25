import type { Location, MapInfo, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { clearingThing } from '../lib/choose.ts';
import type { Deed } from '../lib/lastDeed.ts';
import { usePointedAt } from '../lib/pointedAt.ts';
import type { Changes } from '../lib/recap.ts';
import { factionAt } from '../lib/seats.ts';
import { clearingRim, type Layout, offMapRim } from './boardGeometry.ts';
import { CHANGE, changeSpots } from './changeSpots.ts';
import { arrowEnds, crossesClearing, MapArrow } from './MapArrow.tsx';
import { PieceShape } from './PieceIcon.tsx';
import { FigureShape } from './PlayerMark.tsx';
import { WoodenShape } from './Wooden.tsx';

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
        d={layout.isOnMap(id) ? clearingRim(id, 9) : offMapRim(9)}
        transform={`translate(${x} ${y})`}
        className="deed-place"
      />
    );
  });
}

/** The forest that a pawn slipped into. */
export function DeedForests({ deed, forests }: { deed: Deed; forests: { id: string; ground: string }[] }) {
  const reached = new Set(deed.moves.flatMap(({ to }) => (to.at === 'forest' ? [to.forest] : [])));
  return forests
    .filter(({ id }) => reached.has(id))
    .map(({ id, ground }) => <path key={id} data-deed={id} d={ground} className="deed-forest" />);
}

/** Around the clearings that a line beside the map is about. */
export function PointedPlaces({ layout }: Pick<Props, 'layout'>) {
  const places = usePointedAt((s) => s.places);
  return <DeedPlaces deed={{ places: [...places], moves: [] }} layout={layout} />;
}

/** At the start of your turn: how many pieces more or fewer there are than after your last one. */
export function ChangeTags({ changes, view, layout }: { changes: Changes } & Pick<Props, 'view' | 'layout'>) {
  const spots = changeSpots(changes, view, layout);
  return [...changes].map(([id, all]) => {
    const spot = spots.get(id);
    if (!spot) return null;
    const { left, top, right, bottom, perRow } = spot;
    return (
      <g key={id} data-changed={id} transform={`translate(${left} ${top + 14})`} pointerEvents="none">
        <rect
          y={-14}
          width={right - left}
          height={bottom - top}
          rx={14}
          fill="#1c1c1c"
          stroke="#fff"
          strokeWidth={2}
        />
        {all.map(({ seat, kind, name, count }, i) => (
          <g
            key={`${seat}:${name}`}
            transform={`translate(${(i % perRow) * CHANGE.width + 4} ${Math.floor(i / perRow) * CHANGE.height})`}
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
                    {name === 'warrior' ? (
                      <FigureShape faction={factionAt(view, seat)} />
                    ) : (
                      <WoodenShape faction={factionAt(view, seat)} name={name} />
                    )}
                  </g>
                </>
              ) : (
                <PieceShape {...{ kind, name }} faction={factionAt(view, seat)} size={22} />
              )}
            </g>
          </g>
        ))}
      </g>
    );
  });
}

/** Which way pieces went and how many warriors, in the colour of whoever moved them. */
export function DeedMoves({ deed: { seat, moves }, map, view, layout }: Props) {
  const faction = factionAt(view, seat);
  const thing = (at: Location) => (at.at === 'clearing' ? clearingThing(at.clearing) : `forest:${at.forest}`);
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus
    <g aria-hidden="true" pointerEvents="none">
      {moves.map(({ from, to, warriors }) => {
        const [start, end] = [thing(from), thing(to)];
        const ends = arrowEnds(start, end, map, layout);
        // Then the glow says where.
        if (!ends || crossesClearing(ends, [start, end], map, layout)) return null;
        const key = `${start} ${end}`;
        return (
          <g key={key} data-moved={key}>
            <MapArrow
              ends={ends}
              fill={`var(--color-player-${factionUi(faction).color})`}
              amount={warriors || undefined}
            />
          </g>
        );
      })}
    </g>
  );
}
