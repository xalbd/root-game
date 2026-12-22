import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import { FigureShape, Pawn, Piece } from './PlayerMark.tsx';
import { useDrop, useGrab } from './useDrag.ts';

/* Pieces on the map that can be dragged, or that others can be dragged onto. For use within an SVG, around 0,0. */

interface Owned {
  seat: Seat;
  faction: FactionId;
  /** Where they are. */
  at: Thing;
  size: number;
}

export function MovableWarriors({ seat, faction, at, size, count }: Owned & { count: number }) {
  const grab = useGrab(thingOf({ type: 'warrior', seat }), at);
  return (
    <g {...grab}>
      <Stack count={count}>
        <g transform={`scale(${size})`}>
          <FigureShape faction={faction} />
        </g>
      </Stack>
      <Piece faction={faction} label={count > 0 ? String(count) : ''} size={size} />
    </g>
  );
}

/** How far each piece of a stack shows behind the one before it. */
const STACK_STEP = 4;

/** The pieces behind the first, up to two of them, so that one can be told from many at a glance. */
export function Stack({ count, children }: { count: number; children: ReactNode }) {
  return [2, 1]
    .filter((behind) => behind < count)
    .map((behind) => (
      <g
        key={behind}
        transform={`translate(${behind * STACK_STEP} ${-behind * STACK_STEP})`}
        style={{ filter: `brightness(${1 - behind * 0.22})` }}
      >
        {children}
      </g>
    ));
}

export function MovablePawn({ seat, faction, at, size }: Owned) {
  const grab = useGrab(thingOf({ type: 'pawn', seat }), at);
  return (
    <g {...grab}>
      <Pawn faction={faction} size={size} />
    </g>
  );
}

/** Pieces that can be attacked by dropping one's own on them. */
export function Foe({ seat, at, children }: { seat: Seat; at: Thing; children: ReactNode }) {
  const drop = useDrop(foeSpot(at, seat));
  const dropping = drop['data-dropping'];
  return (
    <g {...drop}>
      {children}
      {dropping && (
        <g fill="transparent">
          <circle r={18} stroke="#1c1c1c" strokeWidth={dropping === 'over' ? 9 : 6} />
          <circle r={18} stroke="#ffffff" strokeWidth={dropping === 'over' ? 5 : 2.5} />
        </g>
      )}
    </g>
  );
}
