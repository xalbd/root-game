import { type ClearingId, mapFor, type PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useEffect, useRef } from 'react';
import type { LoggedBattle } from '../lib/battle.ts';
import type { Marks, Thing } from '../lib/choose.ts';
import type { Deed } from '../lib/lastDeed.ts';
import { showMapAsText, useMapAsText } from '../lib/mapAsText.ts';
import { showWholeMap } from '../lib/mapZoom.ts';
import type { Names } from '../lib/names.ts';
import type { Changes } from '../lib/recap.ts';
import { Board } from './Board.tsx';
import { MapTable } from './MapTable.tsx';
import { ScoreTrack } from './ScoreTrack.tsx';
import { useIsPhone } from './useIsPhone.ts';
import { useMapZoom } from './useMapZoom.ts';

interface Props {
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  /** The battle that goes on or just ended. */
  fight: LoggedBattle | null;
  active: boolean;
  onThing: (thing: Thing) => void;
  log: PublicLogEntry[];
  deed: Deed | null;
  /** What the others did since your last turn, at the start of a new one. */
  changes: Changes | null;
  /** In which order the bots act there (Rootbotics 2.1). */
  showsPriority?: boolean;
}

/** The map, drawn or as text. */
export function MapPanel({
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
  showsPriority = false,
}: Props) {
  const asText = useMapAsText((s) => s.on);
  const map = mapFor(view.mapId, view.terrain);
  const frame = useRef<HTMLDivElement>(null);
  const isPhone = useIsPhone();
  const zoom = useMapZoom(frame, isPhone && !asText);
  const places = [...marks.legal].join();
  // Whatever can be chosen has to be in sight. Bring it up, or show the whole map again if it doesn't fit.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever other places can be chosen
  useEffect(() => {
    const box = frame.current;
    const legal = [...(box?.querySelectorAll('[data-legal]') ?? [])].map((x) => x.getBoundingClientRect());
    if (!box || zoom === 1 || legal.length === 0) return;
    const all = {
      left: Math.min(...legal.map((x) => x.left)),
      right: Math.max(...legal.map((x) => x.right)),
      top: Math.min(...legal.map((x) => x.top)),
      bottom: Math.max(...legal.map((x) => x.bottom)),
    };
    const seen = box.getBoundingClientRect();
    if (all.right - all.left > seen.width || all.bottom - all.top > seen.height) return showWholeMap();
    const by = (from: number, to: number, start: number, end: number) =>
      from < start || to > end ? (from + to - start - end) / 2 : 0;
    box.scrollBy({
      left: by(all.left, all.right, seen.left, seen.right),
      top: by(all.top, all.bottom, seen.top, seen.bottom),
    });
  }, [places]);

  return (
    <section
      aria-label="Map"
      data-map=""
      // Isolated, so that the markers on its track don't lie over explanations that reach onto the map.
      className={`panel relative isolate grid min-h-0 overflow-hidden [grid-area:map] ${asText ? 'lg:grid-rows-[auto_minmax(0,1fr)_auto]' : 'lg:grid-rows-[minmax(0,1fr)_auto]'}`}
    >
      {/* Nothing lies on the map. This is in the options too, and comes up here for whoever uses the keyboard. */}
      <button
        type="button"
        className={`btn lg:min-h-7 lg:px-2 lg:py-0.5 lg:text-xs ${asText ? 'm-1.5 justify-self-start' : 'sr-only z-10 focus-visible:not-sr-only focus-visible:absolute! focus-visible:top-1.5 focus-visible:px-2! focus-visible:left-1/2 focus-visible:-translate-x-1/2'}`}
        onClick={() => showMapAsText(!asText)}
      >
        {asText ? 'As map' : 'As text'}
      </button>
      <div
        ref={frame}
        tabIndex={asText ? 0 : undefined}
        className={asText ? 'min-h-0 overflow-auto' : `min-h-0 ${zoom > 1 ? 'overflow-auto' : ''}`}
      >
        {asText ? (
          <MapTable map={map} view={view} names={names} />
        ) : (
          <div
            className="relative size-full"
            style={zoom > 1 ? { width: `${zoom * 100}%`, height: `${zoom * 100}%` } : undefined}
          >
            <Board
              map={map}
              {...{ view, names, marks, battleAt, fight, active, onThing, log, deed, changes, showsPriority }}
            />
          </div>
        )}
      </div>
      <ScoreTrack view={view} names={names} />
    </section>
  );
}
