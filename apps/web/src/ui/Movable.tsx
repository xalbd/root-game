import type { FactionId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { useArrivingAt } from '../lib/arriving.ts';
import { championThing, clearingOfThing, type Thing, thingOf } from '../lib/choose.ts';
import { foeSpot } from '../lib/drop.ts';
import { type Place, SPOT } from './boardGeometry.ts';
import { Swords } from './Swords.tsx';
import { useCanFight, useDrop, useGrab, useHeldFrom, useIsLeaving, useWarriorsHeld } from './useDrag.ts';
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
  champion,
}: Owned & {
  /** Without the champion. */
  count: number;
  /** Who has the first place, if one of them has a name of its own. */
  champion?: string | undefined;
  /** To which side the others stand behind the first, and how far: 1 is right. */
  lean: number;
  /** Where each of the others stands next to the first, if there is room for all of them. */
  beside: number[] | undefined;
  /** Where each of the others stands if the army is too large for that, but has room on a side. */
  ranks?: Place[] | undefined;
}) {
  const grab = useGrab(thingOf({ type: 'warrior', seat }), at);
  const isFoe = useCanFight(foeSpot(at, seat));
  const held = useWarriorsHeld(seat, at, champion);
  const arriving = useArrivingAt(seat, clearingOfThing(at));
  const here = count - arriving;
  const left = here - held;
  // Once all of them are held, the whole crowd is faint.
  const places = beside?.map((x) => ({ x, row: 0 })) ?? ranks ?? [];
  // Somebody else may have the first place: then the crowd stands behind it, a little to the side.
  const first = champion === undefined ? 1 : 0;
  const aside = first === 1 ? 0 : asideOf(lean);
  const hasCrowd = first === 1 || places.length === 0;
  const behind = beside || ranks ? 0 : CROWD.filter((from) => (left || here) >= from).length;
  // From the back to the front.
  const crowd = Array.from({ length: hasCrowd ? behind + 1 : 0 }, (_, i) => {
    const n = behind - i;
    return {
      n,
      isHeld: left < 1,
      transform: `translate(${aside + lean * n * CROWD_STEP} ${-n * 1.5 - (first === 1 ? 0 : 8)}) scale(${size})`,
    };
  });
  const shown = places.slice(0, Math.max(0, here - first));
  const front = shown.filter((p) => p.row === 0);
  const figures = [
    // Those furthest from the first go first, and arrive last.
    ...shown
      .map(({ x, row }, i) => ({
        n: row,
        isHeld: i + first >= left,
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
      {/* Also beside them, but not over whoever stands between them. */}
      {front.length > 0 &&
        [...(first === 1 ? [0] : []), ...front.map((p) => p.x)].map((x) => (
          <rect key={x} x={x - SPOT / 2} y={-size} width={SPOT} height={2 * size} fill="transparent" />
        ))}
      {hasCrowd && (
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

/** Where the others stand from a champion, if they have no spot of their own. */
export const asideOf = (lean: number) => lean * 19;

/** The warrior with a name of its own, on the first spot of its army. */
export function MovableChampion({ seat, faction, at, size, name }: Owned & { name: string }) {
  const thing = championThing(seat, name);
  const grab = useGrab(thing, at);
  const isFoe = useCanFight(foeSpot(at, seat));
  const isLeaving = useIsLeaving(thing, at);
  if (useArrivingAt(seat, clearingOfThing(at), name) > 0) return null;
  return (
    <g {...grab} data-champion="">
      <ellipse cy={size * 1.08} rx={size} ry={size / 4} fill="#0005" />
      {('data-grab' in grab || isFoe) && (
        <CanRim isFoe={isFoe}>
          {(rim) => (
            <g transform={`scale(${size})`}>
              <Rim faction={faction} isChampion {...rim} />
            </g>
          )}
        </CanRim>
      )}
      <g transform={`scale(${size})`} opacity={isLeaving ? 0.35 : undefined}>
        <WoodenShape faction={faction} isChampion />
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
  champion,
}: Omit<Owned, 'faction'> & { count: number; champion?: string | undefined }) {
  const held = useWarriorsHeld(seat, at, champion);
  const here = count - useArrivingAt(seat, clearingOfThing(at));
  return here > 1 && here > held ? <Count n={here - held} size={size} /> : null;
}

export const CountPill = ({
  n,
  color = '#1c1c1c',
  ink = '#fff',
}: {
  n: number;
  color?: string;
  ink?: string;
}) => (
  <>
    <rect
      x={n > 9 ? -16 : -12}
      y={-11}
      width={n > 9 ? 32 : 24}
      height={22}
      rx={11}
      fill={color}
      stroke="#fff"
      strokeWidth={1.5}
    />
    <text textAnchor="middle" dominantBaseline="central" fontSize={20} fontWeight={700} fill={ink}>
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
