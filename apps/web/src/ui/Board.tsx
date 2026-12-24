import type { ClearingId, MapInfo, PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useRef } from 'react';
import type { LoggedBattle } from '../lib/battle.ts';
import { clearingOfThing, clearingThing, type Marks, type Thing } from '../lib/choose.ts';
import { MAP } from '../lib/drop.ts';
import type { Deed } from '../lib/lastDeed.ts';
import type { Names } from '../lib/names.ts';
import type { Changes } from '../lib/recap.ts';
import { useRoom } from '../lib/store.ts';
import { between, forestGround, type Layout, layoutFor, line } from './boardGeometry.ts';
import { Clearing } from './Clearing.tsx';
import { Forest } from './Forest.tsx';
import { HitPieces } from './HitPieces.tsx';
import { ChangeTags, DeedMoves, DeedPlaces, PointedPlaces } from './LastDeed.tsx';
import { MapItems } from './MapItems.tsx';
import { Motions } from './Motions.tsx';
import { MoveArrows } from './MoveArrows.tsx';
import { NoteTags } from './NoteTags.tsx';
import { Paths, Scenery } from './Scenery.tsx';
import { ThrownDice } from './ThrownDice.tsx';
import { useDrop, useWhereTo } from './useDrag.ts';
import { useIsNarrow } from './useIsNarrow.ts';

interface Props {
  map: MapInfo;
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  fight: LoggedBattle | null;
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

export function Board({
  map,
  view,
  names,
  marks,
  battleAt,
  fight,
  active,
  onThing,
  log,
  deed,
  changes,
}: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const narrow = useIsNarrow(ref, NARROW);
  const layout = useMemo(() => layoutFor(map, narrow), [map, narrow]);
  const scenery = useMemo(() => <Scenery map={map} layout={layout} />, [map, layout]);
  const forests = useMemo(
    () => map.forests.map((f) => ({ ...f, ground: `${line(forestGround(map, layout, f.id))}z` })),
    [map, layout],
  );
  const [from, to] = [marks.arrow?.from, marks.arrow?.to].map((x) => (x ? clearingOfThing(x) : null));
  // How many to take from each clearing is written where the tags of what changed would be.
  const isTaking = [...marks.amounts.keys()].some((x) => x.startsWith('clearing:'));
  const isMoving = useWhereTo() !== null;
  const tags = isTaking || isMoving || marks.notes.size > 0 ? null : changes;
  // Then the rest of the map steps back.
  const hasPlaces = [...marks.legal].some((x) => /^(clearing|forest):/.test(x));
  const isOpen = (id: ClearingId) =>
    marks.legal.has(clearingThing(id)) || marks.chosen.has(clearingThing(id));
  const drop = useDrop(MAP);
  const isBegun = useRoom(({ draft }) => draft.steps.length > 0);
  // Going back in time or returning isn't something that happened, so nothing moves.
  const time = useRoom(({ past }) => (past ? 'past' : 'now'));
  const viewBox = `0 0 ${layout.width} ${layout.height}`;
  const inForests = (view.you !== null && view.pawns[view.you] !== undefined) || undefined;
  return (
    <>
      {/* A layer of its own, because it never changes. Drawing its thousand shapes again with every change on the map takes
    Safari a quarter of a second. */}
      <svg
        viewBox={viewBox}
        aria-hidden="true"
        data-in-forests={inForests}
        className="absolute inset-0 size-full rounded-lg bg-meadow will-change-transform select-none"
      >
        {scenery}
      </svg>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't hold SVG content */}
      <svg
        ref={ref}
        {...drop}
        viewBox={viewBox}
        role="group"
        aria-label="Map"
        // Only a pawn goes into forests, so for everybody else their letters step back.
        data-in-forests={inForests}
        // Then the places are marked, and not what stands there as well. Nor is it part of an action that was begun.
        data-choosing={hasPlaces || isBegun || undefined}
        className="relative size-full rounded-lg select-none"
      >
        {hasPlaces && (
          <path
            d={`M-900-900H2100V1700H-900z${forests
              .filter((f) => marks.legal.has(`forest:${f.id}`))
              .map((f) => f.ground)
              .join('')}`}
            fill="#141a14"
            fillRule="evenodd"
            opacity={0.35}
            pointerEvents="none"
          />
        )}
        {hasPlaces && <OpenPaths map={map} layout={layout} isOpen={isOpen} />}
        {deed && <DeedPlaces {...{ deed, layout }} />}
        {/* Below the clearings, which cover the corners. */}
        {forests.map((forest) => (
          <Forest
            key={forest.id}
            id={forest.id}
            at={layout.forest(forest)}
            ground={forest.ground}
            {...{ view, names, marks, onThing }}
          />
        ))}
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
                note={marks.notes.get(clearingThing(place.id))}
                battle={place.id === battleAt}
                thrown={place.id === fight?.at && fight.rolls !== null}
                onChoose={() => onThing(clearingThing(place.id))}
              />
            )
          );
        })}
        {/* Above the clearings, because the large picture of an item is. */}
        <MapItems {...{ view, layout }} aside={hasPlaces} />
        <NoteTags notes={marks.notes} layout={layout} />
        {tags && <ChangeTags {...{ changes: tags, view, layout }} />}
        {fight && <ThrownDice {...{ fight, names }} at={layout.at(fight.at)} />}
        {deed && <DeedMoves {...{ deed, map, view, layout }} />}
        <Motions key={time} {...{ map, view, layout, log }} />
        {battleAt && <HitPieces {...{ view, names }} id={battleAt} at={layout.at(battleAt)} />}
        <MoveArrows {...{ map, layout }} />
        {from && to && <Arrow layout={layout} from={from} to={to} />}
      </svg>
    </>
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
