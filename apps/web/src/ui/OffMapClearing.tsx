import type { PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { factionUi } from '../factions/index.ts';
import { clearingThing } from '../lib/choose.ts';
import { join, type Names, upper, warriors } from '../lib/names.ts';
import { factionAt } from '../lib/seats.ts';
import {
  besideFirst,
  FIGURE,
  OFF_MAP,
  OFF_MAP_ARMY,
  offMapRim,
  type Point,
  ranksOf,
  standOf,
} from './boardGeometry.ts';
import { CrowdCount, MovableWarriors } from './Movable.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  clearing: NonNullable<PlayerView['ownClearings']>[number];
  at: Point;
  view: PlayerView;
  names: Names;
  legal: boolean;
  /** The question is which warriors go, so they have the edge instead. */
  isWhose: boolean;
  /** Others can be chosen, but this one can't. */
  aside: boolean;
  chosen: boolean;
  active: boolean;
  onChoose: () => void;
}

/** A clearing of a faction's own, which no one else can enter. On the map for everyone to see, though it isn't part of it. */
export function OffMapClearing({
  clearing,
  at,
  view,
  names,
  legal,
  isWhose,
  aside,
  chosen,
  active,
  onChoose,
}: Props) {
  const { id, seat, warriors: n, nextTo } = clearing;
  const thing = clearingThing(id);
  const drop = useDrop(thing);
  const dropping = drop['data-dropping'];
  const faction = factionAt(view, seat);
  const color = `var(--color-player-${factionUi(faction).color})`;
  const name = upper(names.shortClearing(id));
  const label = [
    name,
    `${names.seat(seat)}: ${n > 0 ? warriors(n) : 'no warriors'}`,
    nextTo.length > 0 ? `Next to ${join(nextTo.map(names.clearing))}` : 'Next to no clearing',
    legal && 'you can choose this',
    chosen && 'chosen',
  ]
    .filter(Boolean)
    .join('. ');
  const army = { [seat]: n };
  const stand = standOf([], 1, besideFirst(army, [seat]).get(seat), ranksOf(army, [seat]).get(seat));
  const isLit = (legal && !isWhose) || dropping === 'legal';
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onChoose();
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      {...drop}
      role="button"
      tabIndex={0}
      data-legal={legal || undefined}
      aria-label={label}
      aria-disabled={!active}
      transform={`translate(${at.x} ${at.y})`}
      className={`outline-none group ${active ? 'cursor-pointer' : ''}`}
      onClick={onChoose}
      onKeyDown={onKeyDown}
    >
      <path d={offMapRim(2)} transform="translate(0 5)" fill="#0006" />
      {(isLit || chosen || dropping) && (
        <>
          <path
            d={offMapRim(10)}
            className={isLit ? 'legal-ring' : ''}
            fill={isLit ? 'var(--color-can)' : '#1c1c1c'}
          />
          <path d={offMapRim(6)} fill="#fff" />
        </>
      )}
      <path d={offMapRim(2)} fill="#1c1c1c" />
      <path d={offMapRim(0)} fill={color} />
      <path d={offMapRim(-5)} fill="#1c1c1c" />
      {/* Dark earth, whatever the colours of the page. */}
      <path d={offMapRim(-6.5)} fill="#5a3c2a" />
      <path d={offMapRim(-14)} fill="#47301f" />
      {n > 0 && (
        <g transform={`translate(${OFF_MAP_ARMY.x} ${OFF_MAP_ARMY.y})`}>
          <g className="piece">
            <MovableWarriors {...{ seat, faction, stand }} at={thing} count={n} size={FIGURE} lean={1} />
          </g>
          {stand.number !== null && (
            <g pointerEvents="none" transform={`translate(${stand.number} 0)`}>
              <CrowdCount {...{ seat, faction, champions: [] }} size={FIGURE} at={thing} count={n} />
            </g>
          )}
        </g>
      )}
      {/* At the bottom: the changes of the clearing above reach down to the upper rim. */}
      <g transform={`translate(${-OFF_MAP.width / 2 - 5} ${OFF_MAP.height / 2 - 8})`}>
        <rect y={-12} width={68} height={25} rx={12.5} fill="#fbeadb" stroke="#1c1c1c" strokeWidth={2} />
        <text
          x={34}
          fontSize={17}
          fontWeight={700}
          fill="#1c1c1c"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {name.replace(/^The /, '')}
        </text>
      </g>
      {aside && !dropping && <path d={offMapRim(3)} fill="#141a14" opacity={0.35} pointerEvents="none" />}
      <path
        d={offMapRim(8)}
        className="opacity-0 group-focus-visible:opacity-100"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={4}
        strokeDasharray="12 7"
      />
    </g>
  );
}
