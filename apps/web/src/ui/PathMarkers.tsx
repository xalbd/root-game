import type { MapInfo } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import type { Layout } from './boardGeometry.ts';
import { useDrop } from './useDrag.ts';

/** On each closed path of the Mountain (Law 25.4.2). A click opens it, once a card is chosen for that. */
export function PathMarkers({ map, layout, names }: { map: MapInfo; layout: Layout; names: Names }) {
  // Those of the Marsh are flooded for good.
  if (map.bends) return null;
  return map.closed?.map(([a, b]) => {
    const [p, q] = [layout.at(a), layout.at(b)];
    return (
      <PathMarker
        key={`${a}-${b}`}
        path={`${a}-${b}`}
        between={`${names.shortClearing(a)} and ${names.shortClearing(b)}`}
        x={(p.x + q.x) / 2}
        y={(p.y + q.y) / 2}
      />
    );
  });
}

function PathMarker({ path, between, x, y }: { path: string; between: string; x: number; y: number }) {
  const { decision, draft } = useAsked();
  const thing = thingOf({ type: 'path', path });
  const drop = useDrop(thing);
  const [option] =
    decision?.options.filter((o) => o.subject?.type === 'path' && o.subject.path === path) ?? [];
  const isChosen = draft.steps.some((s) => s.subject === thing);
  const canOpen = option !== undefined && draft.steps.length === 0;
  const open = () => option && gesture({ type: 'pick', picks: { action: option.action, subject: thing } });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    open();
  };
  const button = canOpen && {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Closed path between ${between}. You can open it`,
    className: 'cursor-pointer',
    onClick: open,
    onKeyDown,
  };
  return (
    <g {...drop} {...button} data-closed-path={path} transform={`translate(${x} ${y})`}>
      <title>
        {`Closed path between ${between}. Whoever has pieces beside it may spend any card in their Daylight to open it, for 1 point.`}
      </title>
      {(canOpen || isChosen) && (
        <g className={isChosen ? undefined : 'can-rim'}>
          <circle r={24} fill="var(--color-can)" />
          <circle r={20} fill="#fff" />
        </g>
      )}
      <circle r={17} fill="#8c2f1c" stroke="#fff" strokeWidth={3} />
      <rect x={-10} y={-3.5} width={20} height={7} rx={1.5} fill="#fff" />
    </g>
  );
}
