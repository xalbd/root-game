import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import { Pawn, Piece } from './PlayerMark.tsx';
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
      <Piece faction={faction} label={count > 0 ? String(count) : ''} size={size} />
    </g>
  );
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
