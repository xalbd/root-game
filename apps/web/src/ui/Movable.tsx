import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { useArrivingAt } from '../lib/arriving.ts';
import { clearingOfThing, type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import type { Place } from './boardGeometry.ts';
import { useDrop, useGrab, useHeldFrom } from './useDrag.ts';
import { Pawn, Rim, WoodenShape } from './Wooden.tsx';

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
  beside,
  ranks,
}: Owned & {
  count: number;
  /** To which side the others stand behind the first, and how far: 1 is right. */
  lean: number;
  /** Where each of the others stands next to the first, if there is room for all of them. */
  beside: number[] | undefined;
  /** Where each of the others stands if the army is too large for that, but has room on a side. */
  ranks?: Place[] | undefined;
}) {
  const grab = useGrab(thingOf({ type: 'warrior', seat }), at);
  const held = useHeldFrom(thingOf({ type: 'warrior', seat }), at);
  const arriving = useArrivingAt(seat, clearingOfThing(at));
  const here = count - arriving;
  const left = here - held;
  // Once all of them are held, the whole crowd is faint.
  const behind = beside || ranks ? 0 : CROWD.filter((from) => (left || here) >= from).length;
  // From the back to the front.
  const crowd = Array.from({ length: behind + 1 }, (_, i) => {
    const n = behind - i;
    return {
      n,
      isHeld: left < 1,
      transform: `translate(${lean * n * CROWD_STEP} ${-n * 1.5}) scale(${size})`,
    };
  });
  const places = beside?.map((x) => ({ x, row: 0 })) ?? ranks ?? [];
  const front = places.slice(0, Math.max(0, here - 1)).filter((p) => p.row === 0);
  const ends = [0, ...front.map((p) => p.x)];
  const figures = [
    // Those furthest from the first go first, and arrive last.
    ...places
      .slice(0, Math.max(0, here - 1))
      .map(({ x, row }, i) => ({
        n: row,
        isHeld: i + 1 >= left,
        transform: `translate(${x} ${row * ROW_BEHIND}) scale(${size})`,
      }))
      .toSorted((a, b) => b.n - a.n),
    ...crowd,
  ];
  if (here < 1) return null;
  return (
    <g {...grab}>
      {front.map(({ x }) => (
        <ellipse key={x} cx={x} cy={size * 1.08} rx={size} ry={size / 4} fill="#0005" />
      ))}
      {front.length > 0 && (
        // Also between them.
        <rect
          x={Math.min(...ends)}
          y={-size}
          width={Math.max(...ends) - Math.min(...ends)}
          height={2 * size}
          fill="transparent"
        />
      )}
      <ellipse cx={lean * behind * 2} cy={size * 1.08} rx={size + behind * 3} ry={size / 4} fill="#0005" />
      {'data-grab' in grab && (
        <CanRim>
          {(rim) =>
            figures.map(({ transform }) => (
              <g key={transform} transform={transform}>
                <Rim faction={faction} {...rim} />
              </g>
            ))
          }
        </CanRim>
      )}
      {figures.map(({ n, isHeld, transform }) => (
        <g
          key={transform}
          transform={transform}
          opacity={isHeld ? 0.35 : undefined}
          style={n > 0 ? { filter: `brightness(${1 - n * 0.15})` } : undefined}
        >
          <WoodenShape faction={faction} isBehind={n > 0} />
        </g>
      ))}
    </g>
  );
}

/** Round whatever can be picked up now: violet, with white inside it to show on any ground. */
const CanRim = ({ children }: { children: (rim: { color: string; width: number }) => ReactNode }) => (
  <g className="can-rim">
    {children({ color: 'var(--color-can)', width: 0.34 })}
    {children({ color: '#fff', width: 0.16 })}
  </g>
);

/** How far they stand apart at most. */
const CROWD_STEP = 7;
/** How far a row shows over the one before it. */
const ROW_BEHIND = -7;
/** From how many warriors on another one stands behind, so that a few, several and many can be told apart at a glance. */
const CROWD = [2, 4, 7];

/** On the front figure, below its face, so that it can't belong to anything else. One warrior has none. */
export const Count = ({ n, size }: { n: number; size: number }) => (
  <g transform={`translate(0 ${size * 0.72})`}>
    <CountPill n={n} />
  </g>
);

/** How many warriors are left of a crowd while some are held, over everything else in the clearing. None once all are. */
export function CrowdCount({ seat, at, size, count }: Omit<Owned, 'faction'> & { count: number }) {
  const held = useHeldFrom(thingOf({ type: 'warrior', seat }), at);
  const here = count - useArrivingAt(seat, clearingOfThing(at));
  return here > 1 && here > held ? <Count n={here - held} size={size} /> : null;
}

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
      {'data-grab' in grab && (
        <g className="can-rim" transform={`scale(${size})`}>
          <Rim faction={faction} color="var(--color-can)" width={0.42} />
        </g>
      )}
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
