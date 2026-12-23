import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import { useDrop, useGrab } from './useDrag.ts';
import { Pawn, WoodenShape } from './Wooden.tsx';

/* Pieces on the map that can be dragged, or that others can be dragged onto. For use within an SVG, around 0,0. */

interface Owned {
  seat: Seat;
  faction: FactionId;
  /** Where they are. */
  at: Thing;
  size: number;
}

export function MovableWarriors({
  seat,
  faction,
  at,
  size,
  count,
  lean,
}: Owned & {
  count: number;
  /** To which side the others stand behind the first: 1 is right. */
  lean: 1 | -1;
}) {
  const grab = useGrab(thingOf({ type: 'warrior', seat }), at);
  const behind = CROWD.filter((from) => count >= from).length;
  return (
    <g {...grab}>
      <ellipse cx={lean * behind * 2} cy={size * 1.08} rx={size + behind * 3} ry={size / 4} fill="#0005" />
      <g className={'data-grab' in grab ? 'can-rim' : undefined}>
        {CROWD.map((_, i) => behind - i)
          .filter((n) => n > 0)
          .map((n) => (
            <g
              key={n}
              transform={`translate(${lean * n * 7} ${-n * 1.5}) scale(${size})`}
              style={{ filter: `brightness(${1 - n * 0.15})` }}
            >
              <WoodenShape faction={faction} isBehind />
            </g>
          ))}
        <g transform={`scale(${size})`}>
          <WoodenShape faction={faction} />
        </g>
      </g>
    </g>
  );
}

/** From how many warriors on another one stands behind, so that a few, several and many can be told apart at a glance. */
const CROWD = [2, 4, 7];

/** On the front figure, below its face, so that it can't belong to anything else. One warrior has none. */
export const Count = ({ n, size }: { n: number; size: number }) => (
  <g transform={`translate(0 ${size * 0.72})`}>
    <CountPill n={n} />
  </g>
);

export const CountPill = ({ n, color = '#1c1c1c' }: { n: number; color?: string }) => (
  <>
    <rect
      x={n > 9 ? -14 : -11}
      y={-9.5}
      width={n > 9 ? 28 : 22}
      height={19}
      rx={9.5}
      fill={color}
      stroke="#fff"
      strokeWidth={1.5}
    />
    <text textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={700} fill="#fff">
      {n}
    </text>
  </>
);

/** How far each piece of a stack shows behind the one before it. */
const STACK_STEP = 4.5;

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
      <ellipse cy={size * 1.15} rx={size * 1.2} ry={size * 0.4} fill="#0005" />
      <g className={'data-grab' in grab ? 'can-rim' : undefined}>
        <Pawn faction={faction} size={size} />
      </g>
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
