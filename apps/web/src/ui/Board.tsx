import type { ClearingId, MapInfo, PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useRef } from 'react';
import { clearingOfThing, clearingThing, type Marks, type Thing } from '../lib/choose.ts';
import { MAP } from '../lib/drop.ts';
import type { Deed } from '../lib/lastDeed.ts';
import type { Names } from '../lib/names.ts';
import type { Changes } from '../lib/recap.ts';
import { useRoom } from '../lib/store.ts';
import { between, type Layout, layoutFor } from './boardGeometry.ts';
import { Clearing } from './Clearing.tsx';
import { Forest } from './Forest.tsx';
import { HitPieces } from './HitPieces.tsx';
import { ChangeTags, DeedMoves, DeedPlaces, PointedPlaces } from './LastDeed.tsx';
import { Motions } from './Motions.tsx';
import { Paths, Scenery } from './Scenery.tsx';
import { useDrop } from './useDrag.ts';
import { useIsNarrow } from './useIsNarrow.ts';

interface Props {
  map: MapInfo;
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  /** False when there is nothing for this viewer to choose. */
  active: boolean;
  onThing: (thing: Thing) => void;
  log: PublicLogEntry[];
  /** What to point out, or null. */
  deed: Deed | null;
  changes: Changes | null;
}

/** Below this width in pixels, text on the landscape board would be too small to read. */
const NARROW = 600;

export function Board({ map, view, names, marks, battleAt, active, onThing, log, deed, changes }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const narrow = useIsNarrow(ref, NARROW);
  const layout = useMemo(() => layoutFor(map, narrow), [map, narrow]);
  const scenery = useMemo(() => <Scenery map={map} layout={layout} />, [map, layout]);
  const [from, to] = [marks.arrow?.from, marks.arrow?.to].map((x) => (x ? clearingOfThing(x) : null));
  // Then the rest of the map steps back.
  const hasPlaces = [...marks.legal].some((x) => /^(clearing|forest):/.test(x));
  const isOpen = (id: ClearingId) =>
    marks.legal.has(clearingThing(id)) || marks.chosen.has(clearingThing(id));
  const drop = useDrop(MAP);
  // Going back in time or returning isn't something that happened, so nothing moves.
  const time = useRoom(({ past }) => (past ? 'past' : 'now'));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't hold SVG content
    <svg
      ref={ref}
      {...drop}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="group"
      aria-label="Map"
      // Only a pawn goes into forests, so for everybody else their letters step back.
      data-in-forests={(view.you !== null && view.pawns[view.you] !== undefined) || undefined}
      // Then the places are marked, and not what stands there as well.
      data-choosing={hasPlaces || undefined}
      className="size-full rounded-lg bg-meadow select-none"
    >
      <defs>
        {/* Around the outline of whatever can be picked up: white, then violet. */}
        <filter id="can-rim" x="-40%" y="-40%" width="180%" height="180%">
          <feMorphology in="SourceAlpha" operator="dilate" radius={2.6} result="inner" />
          <feMorphology in="SourceAlpha" operator="dilate" radius={4.8} result="outer" />
          <feFlood floodColor="var(--color-can)" />
          <feComposite in2="outer" operator="in" result="violet" />
          <feFlood floodColor="#fff" />
          <feComposite in2="inner" operator="in" result="white" />
          <feMerge>
            <feMergeNode in="violet" />
            <feMergeNode in="white" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {scenery}
      {hasPlaces && <rect x={-900} y={-900} width="3000" height="2600" fill="#141a14" opacity={0.35} />}
      {hasPlaces && <OpenPaths map={map} layout={layout} isOpen={isOpen} />}
      {deed && <DeedPlaces {...{ deed, layout }} />}
      <PointedPlaces layout={layout} />
      {map.clearings.map((place) => {
        const clearing = view.clearings.find((c) => c.id === place.id);
        return (
          clearing && (
            <Clearing
              key={place.id}
              {...{ clearing, place, view, names, active }}
              at={layout.at(place.id)}
              aside={hasPlaces && !isOpen(place.id) && place.id !== battleAt}
              legal={marks.legal.has(clearingThing(place.id))}
              chosen={marks.chosen.has(clearingThing(place.id))}
              amount={marks.amounts.get(clearingThing(place.id))}
              battle={place.id === battleAt}
              onChoose={() => onThing(clearingThing(place.id))}
            />
          )
        );
      })}
      {map.forests.map((forest) => (
        <Forest
          key={forest.id}
          id={forest.id}
          at={layout.place(forest)}
          {...{ view, names, marks, onThing }}
        />
      ))}
      {/* How many to take from each clearing is written in the same place. */}
      {changes && marks.amounts.size === 0 && <ChangeTags {...{ changes, view, layout }} />}
      {deed && <DeedMoves {...{ deed, map, view, layout }} />}
      <Motions key={time} {...{ map, view, layout, log }} />
      {battleAt && <HitPieces {...{ view, names }} id={battleAt} at={layout.at(battleAt)} />}
      {from && to && <Arrow layout={layout} from={from} to={to} />}
    </svg>
  );
}

/** The paths between clearings that stand out, since they say where a move can go. */
const OpenPaths = ({
  map,
  layout,
  isOpen,
}: {
  map: MapInfo;
  layout: Layout;
  isOpen: (id: ClearingId) => boolean;
}) => (
  <g strokeLinecap="round" fill="none">
    <Paths paths={map.paths.filter((ends) => ends.every(isOpen))} layout={layout} />
  </g>
);

function Arrow({ layout, from, to }: { layout: Layout; from: ClearingId; to: ClearingId }) {
  const [a, b] = between(layout.at(from), layout.at(to));
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g stroke="var(--color-ink)" fill="var(--color-ink)" pointerEvents="none">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={7} />
      <path d="M2 0l-24-15v30z" transform={`translate(${b.x} ${b.y}) rotate(${angle})`} stroke="none" />
    </g>
  );
}
