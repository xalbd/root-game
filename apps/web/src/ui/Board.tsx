import type { ClearingId, MapInfo, PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useRef } from 'react';
import { clearingOfThing, clearingThing, type Marks, type Thing } from '../lib/choose.ts';
import { MAP } from '../lib/drop.ts';
import type { Deed } from '../lib/lastDeed.ts';
import type { Names } from '../lib/names.ts';
import { useRoom } from '../lib/store.ts';
import { between, type Layout, layoutFor } from './boardGeometry.ts';
import { Clearing } from './Clearing.tsx';
import { Forest } from './Forest.tsx';
import { HitPieces } from './HitPieces.tsx';
import { DeedMoves, DeedPlaces } from './LastDeed.tsx';
import { Motions } from './Motions.tsx';
import { Scenery } from './Scenery.tsx';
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
}

/** Below this width in pixels, text on the landscape board would be too small to read. */
const NARROW = 600;

export function Board({ map, view, names, marks, battleAt, active, onThing, log, deed }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const narrow = useIsNarrow(ref, NARROW);
  const layout = useMemo(() => layoutFor(map, narrow), [map, narrow]);
  const scenery = useMemo(() => <Scenery map={map} layout={layout} />, [map, layout]);
  const [from, to] = [marks.arrow?.from, marks.arrow?.to].map((x) => (x ? clearingOfThing(x) : null));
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
      className="size-full rounded-lg bg-meadow select-none"
    >
      {scenery}
      {deed && <DeedPlaces {...{ deed, layout }} />}
      {map.clearings.map((place) => {
        const clearing = view.clearings.find((c) => c.id === place.id);
        return (
          clearing && (
            <Clearing
              key={place.id}
              {...{ clearing, place, view, names, active }}
              at={layout.at(place.id)}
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
      {deed && <DeedMoves {...{ deed, map, view, layout }} />}
      <Motions key={time} {...{ map, view, layout, log }} />
      {battleAt && <HitPieces {...{ view, names }} id={battleAt} at={layout.at(battleAt)} />}
      {from && to && <Arrow layout={layout} from={from} to={to} />}
    </svg>
  );
}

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
