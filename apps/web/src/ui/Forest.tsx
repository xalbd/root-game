import type { PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import type { Marks, Thing } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { FOREST_SPOT, type Point } from './boardGeometry.ts';
import { MovablePawn } from './Movable.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  id: string;
  at: Point;
  view: PlayerView;
  names: Names;
  marks: Marks;
  onThing: (thing: Thing) => void;
}

/** Pawns in a forest, and a ring if the forest itself can be chosen. */
export function Forest({ id, at, view, names, marks, onThing }: Props) {
  const thing = `forest:${id}`;
  const pawns = view.seats.filter(({ seat }) => {
    const place = view.pawns[seat];
    return place?.at === 'forest' && place.forest === id;
  });
  const pieces = pawns.map(({ seat, faction }, i) => (
    <g key={seat} transform={`translate(${(i - (pawns.length - 1) / 2) * 38} 0)`}>
      <MovablePawn {...{ seat, faction }} at={thing} size={15} />
    </g>
  ));
  const drop = useDrop(thing);
  const label = [`Forest ${id}`, ...pawns.map(({ seat }) => `${names.seat(seat)}'s pawn is here`)].join('. ');
  if (!marks.legal.has(thing) && !drop['data-dropping']) {
    if (pawns.length === 0) return null;
    return (
      <g transform={`translate(${at.x} ${at.y})`}>
        <title>{label}</title>
        {pieces}
      </g>
    );
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onThing(thing);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      {...drop}
      role="button"
      tabIndex={0}
      data-legal=""
      aria-label={`${label}. You can choose this`}
      transform={`translate(${at.x} ${at.y})`}
      className="cursor-pointer"
      onClick={() => onThing(thing)}
      onKeyDown={onKeyDown}
    >
      <circle r={FOREST_SPOT} fill="var(--color-forest)" />
      <g fill="none" className="legal-ring">
        <circle r={FOREST_SPOT} stroke="var(--color-can)" strokeWidth={14} />
        <circle r={FOREST_SPOT} stroke="#ffffff" strokeWidth={4} />
      </g>
      {pawns.length === 0 && (
        <text textAnchor="middle" dominantBaseline="central" fontSize={26} fontWeight={700} fill="#fff">
          {id}
        </text>
      )}
      {pieces}
    </g>
  );
}
