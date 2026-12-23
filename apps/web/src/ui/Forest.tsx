import type { PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import type { Marks, Thing } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { FIGURE, FOREST_SPOT, type Point } from './boardGeometry.ts';
import { MovablePawn } from './Movable.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  id: string;
  at: Point;
  /** Its whole outline, on both sides of a river. */
  ground: string;
  view: PlayerView;
  names: Names;
  marks: Marks;
  onThing: (thing: Thing) => void;
}

/** Pawns in a forest, and an edge round all of the forest if it can be chosen. */
export function Forest({ id, at, ground, view, names, marks, onThing }: Props) {
  const thing = `forest:${id}`;
  const pawns = view.seats.filter(({ seat }) => {
    const place = view.pawns[seat];
    return place?.at === 'forest' && place.forest === id;
  });
  const pieces = pawns.map(({ seat, faction }, i) => (
    <g key={seat} transform={`translate(${(i - (pawns.length - 1) / 2) * 48} 0)`}>
      <MovablePawn {...{ seat, faction }} at={thing} size={FIGURE} />
    </g>
  ));
  const drop = useDrop(thing);
  const isDropping = !!drop['data-dropping'];
  const label = [`Forest ${id}`, ...pawns.map(({ seat }) => `${names.seat(seat)}'s pawn is here`)].join('. ');
  if (!marks.legal.has(thing) && !isDropping)
    return (
      <g className="forest" transform={`translate(${at.x} ${at.y})`}>
        <title>{label}</title>
        {/* Pointing at the letter shows how far the forest goes. */}
        <path
          d={ground}
          transform={`translate(${-at.x} ${-at.y})`}
          className="forest-extent"
          pointerEvents="none"
        />
        <circle r={FOREST_SPOT} fill="transparent" />
        {pieces}
      </g>
    );
  const choose = () => onThing(thing);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    choose();
  };
  return (
    <g {...drop} className="cursor-pointer">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the button is the letter, this only makes it larger */}
      <path d={ground} fill="var(--color-can)" fillOpacity={0.14} onClick={choose} data-forest={id} />
      <g fill="none" className="legal-ring" pointerEvents="none" strokeLinejoin="round">
        <path d={ground} stroke="var(--color-can)" strokeWidth={11} />
        <path d={ground} stroke="#ffffff" strokeWidth={4} />
      </g>
      {/* biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG */}
      <g
        role="button"
        tabIndex={0}
        data-legal=""
        aria-label={`${label}. You can choose this`}
        transform={`translate(${at.x} ${at.y})`}
        onClick={choose}
        onKeyDown={onKeyDown}
      >
        <circle r={FOREST_SPOT - 4} fill="var(--color-can)" stroke="#fff" strokeWidth={3} />
        {pawns.length === 0 && (
          <text textAnchor="middle" dominantBaseline="central" fontSize={26} fontWeight={700} fill="#fff">
            {id}
          </text>
        )}
        {pieces}
      </g>
    </g>
  );
}
