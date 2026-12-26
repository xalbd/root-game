import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { useArrivingAt } from '../lib/arriving.ts';
import { championThing, type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import { SPOT, type Stand } from './boardGeometry.ts';
import { Swords } from './Swords.tsx';
import {
  useCanFight,
  useDrop,
  useGrab,
  useHeldFrom,
  useIsLeaving,
  useIsLed,
  useWarriorsHeld,
} from './useDrag.ts';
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
  stand: { champions, places, aside },
}: Owned & {
  /** Without the champions. */
  count: number;
  /** To which side the others stand behind the first, and how far: 1 is right. */
  lean: number;
  stand: Stand;
}) {
  const grab = useGrab(thingOf({ type: 'warrior', seat }), at);
  const isFoe = useCanFight(foeSpot(at, seat));
  const held = useWarriorsHeld(seat, at, namesOf(champions));
  const here = count - useArrivingAt(seat, at);
  const left = here - held;
  const isLed = champions.length > 0;
  const behind = CROWD.filter((from) => (left || here) >= from).length;
  // From the back to the front. Once all of them are held, the whole crowd is faint.
  const crowd = Array.from({ length: behind + 1 }, (_, i) => {
    const n = behind - i;
    const y = -n * 1.5 - (isLed ? 8 : 0);
    return {
      n,
      isHeld: left < 1,
      transform: `translate(${aside + lean * n * CROWD_STEP} ${y}) scale(${size})`,
    };
  });
  const front = places?.slice(0, here).filter((p) => p.row === 0) ?? [];
  const figures =
    places
      ?.slice(0, here)
      .map(({ x, row }, i) => ({
        n: row,
        isHeld: i >= left,
        transform: `translate(${x} ${row * ROW_BEHIND}) scale(${size})`,
      }))
      // Those furthest from the first go first, and arrive last.
      .reverse()
      .toSorted((a, b) => b.n - a.n) ?? crowd;
  if (here < 1) return null;
  return (
    <g {...grab}>
      {front.map(({ x }) => (
        <ellipse key={x} cx={x} cy={size * 1.08} rx={size} ry={size / 4} fill="#0005" />
      ))}
      {/* Also beside them, but not over whoever stands between them. */}
      {(front.length > 1 || isLed) &&
        front.map(({ x }) => (
          <rect key={x} x={x - SPOT / 2} y={-size} width={SPOT} height={2 * size} fill="transparent" />
        ))}
      {!places && (
        <ellipse
          cx={aside + lean * behind * 2}
          cy={size * 1.08}
          rx={size + behind * 3}
          ry={size / 4}
          fill="#0005"
        />
      )}
      {('data-grab' in grab || isFoe) && (
        <CanRim isFoe={isFoe}>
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
const namesOf = (champions: Stand['champions']) => champions.map((x) => x.name);

/** A stack of tokens of one kind that can be picked up, one at a time. */
export function MovableToken({
  thing,
  at,
  size,
  children,
}: {
  thing: Thing;
  at: Thing;
  size: number;
  children: ReactNode;
}) {
  const grab = useGrab(thing, at);
  const isHeld = useHeldFrom(thing, at) > 0;
  const can = 'data-grab' in grab;
  return (
    <g {...grab} opacity={isHeld ? 0.35 : undefined}>
      {can && (
        <g className="can-rim">
          <circle r={size / 2 + 7} fill="var(--color-can)" />
          <circle r={size / 2 + 3} fill="#fff" />
        </g>
      )}
      {children}
    </g>
  );
}

/** A warrior with a name of its own. */
export function MovableChampion({ seat, faction, at, size, name }: Owned & { name: string }) {
  const thing = championThing(seat, name);
  const grab = useGrab(thing, at);
  const isFoe = useCanFight(foeSpot(at, seat));
  const isLeaving = useIsLeaving(thing, at);
  if (useArrivingAt(seat, at, name) > 0) return null;
  return (
    <g {...grab} data-champion={name}>
      <ellipse cy={size * 1.08} rx={size} ry={size / 4} fill="#0005" />
      {('data-grab' in grab || isFoe) && (
        <CanRim isFoe={isFoe}>
          {(rim) => (
            <g transform={`scale(${size})`}>
              <Rim {...{ faction, name }} {...rim} />
            </g>
          )}
        </CanRim>
      )}
      <g transform={`scale(${size})`} opacity={isLeaving ? 0.35 : undefined}>
        <WoodenShape {...{ faction, name }} />
      </g>
    </g>
  );
}

/** Round whatever can be picked up now, or attacked by what is held: violet, with white inside it to show on any ground. */
const CanRim = ({
  isFoe,
  children,
}: {
  isFoe: boolean;
  children: (rim: { color: string; width: number }) => ReactNode;
}) => (
  <g className={isFoe ? undefined : 'can-rim'}>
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
export function CrowdCount({
  seat,
  at,
  size,
  count,
  champions,
  leaders = 0,
}: Omit<Owned, 'faction'> & {
  /** Without the champions. */
  count: number;
  champions: Stand['champions'];
  /** How many of the champions are part of the crowd, and of its number. */
  leaders?: number;
}) {
  const held = useWarriorsHeld(seat, at, namesOf(champions));
  const led = useIsLed(seat, at, namesOf(champions)) ? 1 : 0;
  const here = count - useArrivingAt(seat, at);
  const all = here + leaders;
  return all > 1 && here > held ? <Count n={all - held - Math.min(led, leaders)} size={size} /> : null;
}

const CountPill = ({ n }: { n: number }) => (
  <>
    <rect
      x={n > 9 ? -16 : -12}
      y={-11}
      width={n > 9 ? 32 : 24}
      height={22}
      rx={11}
      fill="#1c1c1c"
      stroke="#fff"
      strokeWidth={1.5}
    />
    <text textAnchor="middle" dominantBaseline="central" fontSize={20} fontWeight={700} fill="#fff">
      {n}
    </text>
  </>
);

/** How far each piece of a stack shows beside the one before it: far enough to count two or three without a number. */
const STACK_STEP = 10;

/** The pieces beside the first, up to two of them, fanned out like real ones on a table. */
export function Stack({ count, children }: { count: number; children: ReactNode }) {
  return [2, 1]
    .filter((behind) => behind < count)
    .map((behind) => (
      <g
        key={behind}
        transform={`translate(${behind * STACK_STEP} ${-behind * 2})`}
        style={{ filter: `brightness(${1 - behind * 0.1})` }}
      >
        {children}
      </g>
    ));
}

/** On the lower edge of a stack of tokens, the same as on armies. */
export const StackCount = ({ n, size }: { n: number; size: number }) =>
  n > 1 ? (
    <g transform={`translate(${size / 2 + 9} ${size / 4})`} data-stack={n}>
      <CountPill n={n} />
    </g>
  ) : null;

export function MovablePawn({ seat, faction, at, size }: Owned) {
  const grab = useGrab(thingOf({ type: 'pawn', seat }), at);
  const isFoe = useCanFight(foeSpot(at, seat));
  return (
    <g {...grab}>
      <ellipse cy={size * 1.15} rx={size * 1.2} ry={size * 0.4} fill="#0005" />
      {('data-grab' in grab || isFoe) && (
        <g className={isFoe ? undefined : 'can-rim'} transform={`scale(${size})`}>
          <Rim faction={faction} color="var(--color-can)" width={0.42} />
        </g>
      )}
      <Pawn faction={faction} size={size} />
    </g>
  );
}

/** Pieces that can be attacked by dropping one's own on them, or by a click. */
export function Foe({
  seat,
  at,
  shape,
  children,
}: {
  seat: Seat;
  at: Thing;
  shape: 'figure' | 'square' | 'round';
  children: ReactNode;
}) {
  const drop = useDrop(foeSpot(at, seat));
  const dropping = drop['data-dropping'];
  const canFight = useCanFight(foeSpot(at, seat));
  const color = dropping === 'over' ? '#1c1c1c' : 'var(--color-can)';
  return (
    <g {...drop}>
      {children}
      {/* Figures have an edge of their own then, which leaves their faces in sight. */}
      {dropping && !(canFight && shape === 'figure') && (
        <g fill="transparent">
          {[
            { stroke: '#fff', strokeWidth: 9 },
            { stroke: color, strokeWidth: 4.5 },
          ].map((look) =>
            shape === 'square' ? (
              <rect key={look.stroke} x={-19} y={-19} width={38} height={38} rx={7} {...look} />
            ) : (
              <circle key={look.stroke} r={20} {...look} />
            ),
          )}
        </g>
      )}
    </g>
  );
}

/** Crossed swords on pieces that what is held can battle. To be drawn above all pieces, or a neighbour would hide them. */
export function FoeBadge({ seat, at }: { seat: Seat; at: Thing }) {
  const drop = useDrop(foeSpot(at, seat));
  if (!useCanFight(foeSpot(at, seat))) return null;
  return (
    <g {...drop} data-can-fight="" transform="translate(17 -19)">
      <Swords r={15} fill={drop['data-dropping'] === 'over' ? '#1c1c1c' : 'var(--color-can)'} />
    </g>
  );
}
