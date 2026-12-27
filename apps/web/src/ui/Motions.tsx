import type { Location, MapInfo, PlayerView, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setOut } from '../lib/arriving.ts';
import { thingOf } from '../lib/choose.ts';
import { wasDropped } from '../lib/drag.ts';
import { type Motion, motionsSince } from '../lib/motion.ts';
import { factionAt } from '../lib/seats.ts';
import {
  besideFirst,
  FIGURE,
  type Layout,
  lineUp,
  OFF_MAP_ARMY,
  type Point,
  ROWS,
  SLOT,
  slotSpots,
  spotFor,
  TOKEN,
} from './boardGeometry.ts';
import { campsRoom } from './Camps.tsx';
import { Count } from './Movable.tsx';
import { PieceShape } from './PieceIcon.tsx';
import { Pawn, WoodenShape } from './Wooden.tsx';

/** How long one thing takes, as in styles.css, and how long after it the next one starts. */
const LASTS = 600;
const APART = 250;
/** A long turn doesn't hold anybody up: what comes later all starts together. */
const MAX_WAIT = 1500;
const waitOf = (step: number) => Math.min(MAX_WAIT, step * APART);
/** The part of the way at which a piece is where it goes, as in styles.css. */
const THERE_AT = 0.85;
/** Then nothing is on its way, and everything is just there. */
const prefersStill = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface Props {
  map: MapInfo;
  view: PlayerView;
  layout: Layout;
  log: PublicLogEntry[];
}
interface Batch {
  key: number;
  steps: Motion[][];
}

/**
 * Pieces on their way, drawn over a map that already shows where everything ended up. So nobody has to wait for it, and
 * nothing is lost if it is cut short.
 */
export function Motions({ map, view, layout, log }: Props) {
  const seen = useRef(log.length);
  const [batch, setBatch] = useState<Batch | null>(null);

  // Before anything is drawn, so that nobody sees them arrive too early.
  useLayoutEffect(() => {
    if (log.length === seen.current) return;
    const before = seen.current;
    seen.current = log.length;
    const steps = motionsSince(log, before);
    // Whoever dragged a piece there has just seen it move.
    const shown = wasDropped(before) ? steps.filter(([m]) => m?.type !== 'move') : steps;
    setBatch(shown.length > 0 ? { key: log.length, steps: shown } : null);
  }, [log]);
  useEffect(() => {
    if (!batch) return;
    const timer = setTimeout(() => setBatch(null), MAX_WAIT + LASTS);
    return () => clearTimeout(timer);
  }, [batch]);
  useLayoutEffect(() => {
    if (!batch || prefersStill()) return;
    const groups = batch.steps.flatMap((step, i) =>
      step.flatMap((m) =>
        m.type === 'move' && m.kind === 'warrior'
          ? [
              {
                arrive: setOut(m.seat, thingOf(m.to), m.count, championOf(m.name)),
                after: waitOf(i) + LASTS * THERE_AT,
              },
            ]
          : [],
      ),
    );
    const timers = groups.map(({ arrive, after }) => setTimeout(arrive, after));
    return () => {
      timers.forEach(clearTimeout);
      for (const { arrive } of groups) arrive();
    };
  }, [batch]);

  if (!batch) return null;
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus
    <g key={batch.key} aria-hidden="true" pointerEvents="none">
      {batch.steps.flatMap((step, i) => {
        const wait = i * APART;
        return step.map((motion) => {
          const from = spotOf(motion, motion.type === 'move' ? motion.from : motion.at);
          const to = motion.type === 'move' ? spotOf(motion, motion.to) : from;
          const style = {
            '--from': `${from.x}px, ${from.y}px`,
            '--to': `${to.x}px, ${to.y}px`,
            animationDelay: `${waitOf(i)}ms`,
          } as CSSProperties;
          const { seat, kind, name, type } = motion;
          return (
            <g
              key={`${wait} ${seat} ${kind} ${name} ${from.x} ${from.y}`}
              className={`motion-${type}`}
              style={style}
            >
              <Moving
                motion={motion}
                faction={factionAt(view, seat)}
                beside={besideFirst(
                  { [seat]: motion.count },
                  rowAt(motion.type === 'move' ? motion.to : motion.at, seat),
                ).get(seat)}
              />
            </g>
          );
        });
      })}
    </g>
  );

  function rowAt(at: Location, seat: Seat): Seat[] {
    const clearing = at.at === 'clearing' ? view.clearings.find((c) => c.id === at.clearing) : undefined;
    return lineUp(view, clearing, seat);
  }
  function spotOf({ kind, name, seat }: Motion, at: Location): Point {
    if (at.at === 'forest') {
      const forest = map.forests.find((f) => f.id === at.forest);
      if (!forest) return { x: 0, y: 0 };
      const { x, y } = layout.forest(forest);
      const camp = kind === 'warrior' ? campsRoom(view, map, layout, forest.id) : { x: 0, y: 0 };
      return { x: x + camp.x, y: y + camp.y };
    }
    const middle = layout.at(at.clearing);
    const { x, y } = layout.isOnMap(at.clearing) ? inside(kind, name, seat, at.clearing) : OFF_MAP_ARMY;
    return { x: middle.x + x, y: middle.y + y };
  }
  function inside(kind: Motion['kind'], name: string, seat: Seat, id: string): Point {
    if (kind === 'warrior' || kind === 'pawn')
      return spotFor(seat, rowAt({ at: 'clearing', clearing: id }, seat));
    const clearing = view.clearings.find((c) => c.id === id);
    if (kind !== 'building' || !clearing) return { x: 0, y: ROWS.tokens };
    // A building that is gone left from one of the slots. Which one doesn't matter.
    const slot = clearing.buildings.findLastIndex((b) => b.seat === seat && b.name === name);
    return slotSpots(clearing.slots)[slot < 0 ? clearing.buildings.length : slot] ?? { x: 0, y: ROWS.slots };
  }
}

const championOf = (name: string) => (name === 'warrior' ? undefined : name);

interface MovingProps {
  motion: Motion;
  faction: string;
  /** Where the others of a few warriors go, next to the first. */
  beside: number[] | undefined;
}
function Moving({ motion: { kind, name, count }, faction, beside }: MovingProps) {
  switch (kind) {
    case 'warrior':
      return (
        <>
          {[...(beside ?? []), 0].map((x) => (
            <g key={x} transform={`translate(${x} 0) scale(${FIGURE})`}>
              <WoodenShape faction={faction} name={name} />
            </g>
          ))}
          {count > 1 && !beside && <Count n={count} size={FIGURE} faction={faction} />}
        </>
      );
    case 'pawn':
      return <Pawn faction={faction} size={FIGURE} />;
    default:
      return (
        <PieceShape faction={faction} kind={kind} name={name} size={kind === 'building' ? SLOT + 1 : TOKEN} />
      );
  }
}
