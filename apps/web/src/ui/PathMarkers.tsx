import type { MapInfo, Option, PlayerView } from '@root/engine';
import type { KeyboardEvent, ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import { thingOf } from '../lib/choose.ts';
import { banditsIn, endsOf } from '../lib/hirelings.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { type Layout, pathSpot, SIGN } from './boardGeometry.ts';
import { useDrop } from './useDrag.ts';
import { WoodenShape } from './Wooden.tsx';

interface Props {
  view: PlayerView;
  map: MapInfo;
  layout: Layout;
  names: Names;
}
/** A closed path of the Mountain (Law 25.4.2), a bandit (22.2), or nothing yet where one can go. A click chooses it. */
export function PathMarkers({ view, map, layout, names }: Props) {
  const { decision, draft } = useAsked();
  const optionFor = (path: string) =>
    decision?.options.find((o) => o.subject?.type === 'path' && o.subject.path === path);
  // Those of the Marsh are flooded for good.
  const closed = map.bends ? [] : (map.closed ?? []).map(([a, b]) => `${a}-${b}`);
  const bandits = new Map(banditsIn(view).map((x) => [x.path, x]));
  const free = map.paths
    .map(([a, b]) => `${a}-${b}`)
    .filter((path) => !bandits.has(path) && optionFor(path) !== undefined);
  const marker = (path: string, called: string, about: string, children: ReactNode) => {
    const [a, b] = endsOf(path);
    const between = `between ${names.shortClearing(a)} and ${names.shortClearing(b)}`;
    return (
      <PathMarker
        key={path}
        {...{ path, children }}
        option={draft.steps.length === 0 ? optionFor(path) : undefined}
        isChosen={draft.steps.some((s) => s.subject === thingOf({ type: 'path', path }))}
        name={`${called} ${between}`}
        about={about}
        {...pathSpot(map, layout, [a, b])}
      />
    );
  };
  return (
    <>
      {closed.map((path) =>
        marker(
          path,
          'Closed path',
          'Whoever has pieces beside it may spend any card in their Daylight to open it, for 1 point.',
          <g data-closed-path={path}>
            <circle r={SIGN} fill="#8c2f1c" stroke="#fff" strokeWidth={3} />
            <rect x={-10} y={-3.5} width={20} height={7} rx={1.5} fill="#fff" />
          </g>,
        ),
      )}
      {[...bandits.values()].map(({ path, seat, id }) => {
        const { color } = factionUi(id);
        return marker(
          path,
          `${names.seat(seat)}: a bandit on the path`,
          'Enemies who move past it lose one of the pieces that move, or a Vagabond damages an item.',
          <g data-bandit={path}>
            <circle r={SIGN} fill="#fff" stroke={`var(--color-player-${color})`} strokeWidth={3} />
            <g transform="translate(-0.5 0) scale(12.5)">
              <WoodenShape faction={id} />
            </g>
          </g>,
        );
      })}
      {free.map((path) =>
        marker(
          path,
          'Path',
          '',
          <g>
            <circle r={13} fill="#fff" />
            <path d="M-6 0H6M0-6V6" stroke="var(--color-can)" strokeWidth={3.5} strokeLinecap="round" />
          </g>,
        ),
      )}
    </>
  );
}

function PathMarker({
  path,
  option,
  isChosen,
  name,
  about,
  children,
  x,
  y,
}: {
  path: string;
  option: Option | undefined;
  isChosen: boolean;
  name: string;
  about: string;
  children: ReactNode;
  x: number;
  y: number;
}) {
  const thing = thingOf({ type: 'path', path });
  const drop = useDrop(thing);
  const choose = () => option && gesture({ type: 'pick', picks: { action: option.action, subject: thing } });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    choose();
  };
  const button = option && {
    role: 'button',
    tabIndex: 0,
    'aria-label': `${name}. You can ${option.action === 'openPath' ? 'open it' : 'choose this'}`,
    className: 'cursor-pointer',
    onClick: choose,
    onKeyDown,
  };
  return (
    <g {...drop} {...button} transform={`translate(${x} ${y})`}>
      <title>{`${name}. ${about}`.trim()}</title>
      {(option || isChosen) && (
        <g className={isChosen ? undefined : 'can-rim'}>
          <circle r={24} fill="var(--color-can)" />
          <circle r={20} fill="#fff" />
        </g>
      )}
      {children}
    </g>
  );
}
