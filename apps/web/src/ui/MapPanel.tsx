import { type ClearingId, getMap, type PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useEffect, useRef, useState } from 'react';
import type { Marks, Thing } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { Board } from './Board.tsx';
import { MapTable } from './MapTable.tsx';
import { ScoreTrack } from './ScoreTrack.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  active: boolean;
  onThing: (thing: Thing) => void;
  log: PublicLogEntry[];
}

/** The map, drawn or as text. */
export function MapPanel({ view, names, marks, battleAt, active, onThing, log }: Props) {
  const [asText, setAsText] = useState(false);
  const map = getMap(view.mapId);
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

  const button = (
    <button
      type="button"
      className={`btn lg:min-h-7 lg:px-2 lg:py-0.5 lg:text-xs ${asText ? 'order-first m-1.5 justify-self-start' : 'absolute bottom-0.5 left-[63.5%] -translate-x-1/2 lg:bottom-1.5'}`}
      onClick={() => setAsText(!asText)}
    >
      {asText ? 'As map' : 'As text'}
    </button>
  );
  return (
    <section
      ref={panel}
      aria-label="Map"
      data-map=""
      className={`panel relative grid min-h-0 overflow-hidden [grid-area:map] max-lg:content-start max-lg:overflow-y-auto ${asText ? 'lg:grid-rows-[auto_minmax(0,1fr)_auto]' : 'lg:grid-rows-[minmax(0,1fr)_auto]'}`}
    >
      <div
        tabIndex={asText ? 0 : undefined}
        className={asText ? 'min-h-0 overflow-auto' : 'relative min-h-0'}
      >
        {asText ? (
          <MapTable map={map} view={view} names={names} />
        ) : (
          <Board map={map} {...{ view, names, marks, battleAt, active, onThing, log }} />
        )}
        {/* Below the lower middle clearing, where the Autumn map leaves a gap in both of its layouts. */}
        {!asText && button}
      </div>
      {asText && button}
      <ScoreTrack view={view} names={names} />
    </section>
  );
}
