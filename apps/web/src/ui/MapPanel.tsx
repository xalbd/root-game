import { type ClearingId, mapFor, type PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useEffect, useRef } from 'react';
import type { LoggedBattle } from '../lib/battle.ts';
import type { Marks, Thing } from '../lib/choose.ts';
import type { Deed } from '../lib/lastDeed.ts';
import { showMapAsText, useMapAsText } from '../lib/mapAsText.ts';
import type { Names } from '../lib/names.ts';
import type { Changes } from '../lib/recap.ts';
import { Board } from './Board.tsx';
import { MapTable } from './MapTable.tsx';
import { ScoreTrack } from './ScoreTrack.tsx';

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
  const panel = useRef<HTMLElement>(null);
  const places = [...marks.legal].join();
  // On a phone, part of the map is out of sight. Bring up the middle of what can be chosen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever other places can be chosen
  useEffect(() => {
    const frame = panel.current?.getBoundingClientRect();
    const legal = [...(panel.current?.querySelectorAll('[data-legal]') ?? [])].map((x) =>
      x.getBoundingClientRect(),
    );
    if (!frame || legal.length === 0) return;
    const [top, bottom] = [Math.min(...legal.map((x) => x.top)), Math.max(...legal.map((x) => x.bottom))];
    if (top >= frame.top && bottom <= frame.bottom) return;
    panel.current?.scrollBy({ top: (top + bottom) / 2 - (frame.top + frame.bottom) / 2 });
  }, [places]);

  return (
    <section
      ref={panel}
      aria-label="Map"
      data-map=""
      className={`panel relative grid min-h-0 overflow-hidden [grid-area:map] max-lg:content-start max-lg:overflow-y-auto ${asText ? 'lg:grid-rows-[auto_minmax(0,1fr)_auto]' : 'lg:grid-rows-[minmax(0,1fr)_auto]'}`}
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
        tabIndex={asText ? 0 : undefined}
        className={asText ? 'min-h-0 overflow-auto' : 'relative min-h-0'}
      >
        {asText ? (
          <MapTable map={map} view={view} names={names} />
        ) : (
          <Board
            map={map}
            {...{ view, names, marks, battleAt, fight, active, onThing, log, deed, changes, showsPriority }}
          />
        )}
      </div>
      <ScoreTrack view={view} names={names} />
    </section>
  );
}
