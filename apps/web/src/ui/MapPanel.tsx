import { type ClearingId, getMap, type PlayerView } from '@root/engine';
import { useState } from 'react';
import type { Marks } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { Board } from './Board.tsx';
import { MapTable } from './MapTable.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  active: boolean;
}

/** The map, drawn or as text. */
export function MapPanel({ view, names, marks, battleAt, active }: Props) {
  const [asText, setAsText] = useState(false);
  const map = getMap(view.mapId);
  return (
    <section
      aria-label="Map"
      className={`panel relative grid min-h-0 overflow-hidden [grid-area:map] ${asText ? 'lg:grid-rows-[auto_minmax(0,1fr)]' : ''}`}
    >
      <div className={asText ? 'min-h-0 overflow-auto' : 'lg:absolute lg:inset-0'}>
        {asText ? (
          <MapTable map={map} view={view} names={names} />
        ) : (
          <Board
            map={map}
            onClearing={(clearing) => gesture({ type: 'clearing', clearing })}
            {...{ view, names, marks, battleAt, active }}
          />
        )}
      </div>
      {/* Below the lower middle clearing, where the Autumn map leaves a gap in both of its layouts. */}
      <button
        type="button"
        className={`btn ${asText ? 'order-first m-1.5 justify-self-start' : 'absolute bottom-0.5 left-[63.5%] -translate-x-1/2 lg:bottom-1.5'}`}
        onClick={() => setAsText(!asText)}
      >
        {asText ? 'As map' : 'As text'}
      </button>
    </section>
  );
}
