import { type ClearingId, type MapInfo, markersOf, type PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useRef } from 'react';
import { factionUi } from '../factions/index.ts';
import type { LoggedBattle } from '../lib/battle.ts';
import { clearingThing, type Marks, noMarks, stageOf, type Thing, takenFrom } from '../lib/choose.ts';
import { asksWhichWarriors, MAP } from '../lib/drop.ts';
import { watchedPaths } from '../lib/hirelings.ts';
import type { Deed } from '../lib/lastDeed.ts';
import type { Names } from '../lib/names.ts';
import type { Changes } from '../lib/recap.ts';
import { useRoom } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import {
  campsIn,
  clearanceAround,
  forestGround,
  type Layout,
  layoutFor,
  line,
  wayBetween,
} from './boardGeometry.ts';
import { campsRoom, othersIn } from './Camps.tsx';
import { Clearing } from './Clearing.tsx';
import { pawnSpots } from './campRoom.ts';
import { Forest, LegalLetters } from './Forest.tsx';
import { HitPieces } from './HitPieces.tsx';
import { Landmarks } from './Landmarks.tsx';
import { ChangeTags, DeedForests, DeedMoves, DeedPlaces, PointedPlaces } from './LastDeed.tsx';
import { arrowEnds, MapArrow } from './MapArrow.tsx';
import { MapItems } from './MapItems.tsx';
import { Motions } from './Motions.tsx';
import { MoveArrows } from './MoveArrows.tsx';
import { NoteTags } from './NoteTags.tsx';
import { OffMapClearing } from './OffMapClearing.tsx';
import { PathMarkers } from './PathMarkers.tsx';
import { PickPieces } from './PickPieces.tsx';
import { Paths, Scenery } from './Scenery.tsx';
import { ThrownDice } from './ThrownDice.tsx';
import { useDrop, useWhereTo } from './useDrag.ts';
import { useIsNarrow } from './useIsNarrow.ts';
import { useIsPhone } from './useIsPhone.ts';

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
  showsPriority: boolean;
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
  showsPriority,
}: Props) {
  const ref = useRef<SVGSVGElement>(null);
  // A phone has the usual map at full width, which leaves room below it, and fingers enlarge it.
  const isPhone = useIsPhone();
  const narrow = useIsNarrow(ref, NARROW) && !isPhone;
  const layout = useMemo(() => layoutFor(map, narrow), [map, narrow]);
  const rooms = new Map(
    map.forests
      .filter(({ id }) => campsIn(view, id).length > 0)
      .map(({ id }) => [id, campsRoom(view, map, layout, id)]),
  );
  // Whoever is there covers the letter that is printed there.
  const covered = map.forests
    .filter(({ id }) => view.forests?.[id]?.length || rooms.has(id))
    .map(({ id }) => id)
    .join('');
  const scenery = useMemo(() => <Scenery {...{ map, layout, covered }} />, [map, layout, covered]);
  const forests = useMemo(
    () => map.forests.map((f) => ({ ...f, ground: `${line(forestGround(map, layout, f.id))}z` })),
    [map, layout],
  );
  const arrow = marks.arrow && arrowEnds(marks.arrow.from, marks.arrow.to, map, layout);
  // How many to take from each clearing is written where the tags of what changed would be.
  const isTaking = [...marks.amounts.keys()].some((x) => x.startsWith('clearing:'));
  const isMoving = useWhereTo() !== null;
  const tags = isTaking || isMoving || marks.notes.size > 0 ? null : changes;
  const { decision, draft } = useAsked();
  // On a phone the edge stays on the clearings, which are easier to tap.
  const isWhose = !isPhone && decision !== null && asksWhichWarriors(decision, stageOf(decision, draft));
  // Then the rest of the map steps back.
  const hasPlaces = !isWhose && [...marks.legal].some((x) => /^(clearing|forest):/.test(x));
  const isOpen = (id: ClearingId) =>
    marks.legal.has(clearingThing(id)) || marks.chosen.has(clearingThing(id));
  const drop = useDrop(MAP);
  const hitAt = (decision && takenFrom(decision)) ?? battleAt;
  const isBegun = useRoom(({ draft }) => draft.steps.length > 0);
  // Going back in time or returning isn't something that happened, so nothing moves.
  const time = useRoom(({ past }) => (past ? 'past' : 'now'));
  const priority = showsPriority ? markersOf(view.mapId) : null;
  // So that it stays where it is while the question below it grows and shrinks.
  const preserveAspectRatio = isPhone ? 'xMidYMin' : undefined;
  const viewBox = `0 0 ${layout.width} ${layout.height}`;
  const own = view.seats.find((s) => s.seat === view.you);
  const inForests =
    (own && (view.pawns[own.seat] !== undefined || factionUi(own.faction).roams)) || undefined;
  return (
    <>
      {/* A layer of its own, because it never changes. Drawing its thousand shapes again with every change on the map takes
    Safari a quarter of a second. */}
      <svg
        {...{ viewBox, preserveAspectRatio }}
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
        {...{ viewBox, preserveAspectRatio }}
        role="group"
        aria-label="Map"
        // Few go into forests, so for everybody else their letters step back.
        data-in-forests={inForests}
        // Then the places are marked, and not what stands there as well. Nor is it part of an action that was begun.
        data-choosing={hasPlaces || (isBegun && !isWhose) || undefined}
        // Browsers ask only the whole drawing about fingers, not a piece in it. `useMapZoom` moves the map instead.
        className="relative size-full touch-none rounded-lg select-none"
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
        {deed && <DeedForests {...{ deed, forests }} />}
        {deed && <DeedPlaces {...{ deed, layout }} />}
        {/* Below the clearings, which cover the corners. */}
        {forests.map((forest) => (
          <Forest
            key={forest.id}
            id={forest.id}
            at={layout.forest(forest)}
            ground={forest.ground}
            clearance={clearanceAround(layout, map, layout.forest(forest))}
            room={rooms.get(forest.id) ?? null}
            pawnsAt={pawnSpots(map, layout, forest.id, othersIn(view, forest.id), watchedPaths(view))}
            {...{ view, names, onThing }}
            marks={isWhose ? noMarks : marks}
          />
        ))}
        <PointedPlaces layout={layout} />
        <PathMarkers {...{ map, layout, names, view }} />
        {map.clearings.map((place) => {
          const clearing = view.clearings.find((c) => c.id === place.id);
          return (
            clearing && (
              <Clearing
                key={place.id}
                {...{ clearing, place, view, names, active, isWhose }}
                at={layout.at(place.id)}
                aside={hasPlaces && !isOpen(place.id) && place.id !== battleAt}
                legal={marks.legal.has(clearingThing(place.id))}
                chosen={marks.chosen.has(clearingThing(place.id))}
                amount={marks.amounts.get(clearingThing(place.id))}
                note={marks.notes.get(clearingThing(place.id))}
                battle={place.id === battleAt}
                thrown={place.id === fight?.at && fight.rolls !== null}
                priority={priority ? priority.indexOf(place.id) + 1 : null}
                onChoose={() => onThing(clearingThing(place.id))}
              />
            )
          );
        })}
        {view.ownClearings?.map((clearing) => {
          const thing = clearingThing(clearing.id);
          return (
            <OffMapClearing
              key={clearing.id}
              {...{ clearing, view, names, active, isWhose }}
              at={layout.at(clearing.id)}
              aside={hasPlaces && !isOpen(clearing.id)}
              legal={marks.legal.has(thing)}
              chosen={marks.chosen.has(thing)}
              onChoose={() => onThing(thing)}
            />
          );
        })}
        {/* Above the clearings, because the large picture of an item is. */}
        <MapItems {...{ view, layout }} aside={hasPlaces} />
        <Landmarks {...{ map, layout, view, names }} />
        {tags && <ChangeTags {...{ changes: tags, view, layout }} />}
        {fight && <ThrownDice {...{ fight, names }} at={layout.at(fight.at)} />}
        {deed && <DeedMoves {...{ deed, map, view, layout }} />}
        <Motions key={time} {...{ map, view, layout, log }} />
        {hitAt && <HitPieces {...{ view, names }} id={hitAt} at={layout.at(hitAt)} />}
        <PickPieces {...{ map, view, names, layout }} forests={map.forests} />
        <MoveArrows {...{ map, layout }} />
        <LegalLetters
          {...{ view, marks }}
          forests={map.forests.map((f) => ({
            id: f.id,
            at: layout.forest(f),
            room: rooms.get(f.id) ?? null,
            clearance: () => clearanceAround(layout, map, layout.forest(f)),
          }))}
        />
        <NoteTags notes={marks.notes} layout={layout} />
        {arrow && (
          <g pointerEvents="none">
            <MapArrow ends={arrow} fill="#1c1c1c" />
          </g>
        )}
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
    <Paths
      paths={map.paths.filter((ends) => ends.every(isOpen)).flatMap(([a, b]) => wayBetween(map, a, b))}
      layout={layout}
    />
  </g>
);
