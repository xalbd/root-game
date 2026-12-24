import type { ClearingId, PlayerView, Subject } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { spreadLabel } from '../lib/choiceText.ts';
import { type Spread, stageOf, thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import {
  armiesOf,
  besideFirst,
  championIn,
  FIGURE,
  middleOf,
  middleOfRest,
  type Point,
  ranksOf,
  SLOT,
  slotSpots,
  spotFor,
  standingIn,
  TOKEN,
  tokenSpots,
} from './boardGeometry.ts';
import { crowdLean, grouped } from './Clearing.tsx';
import { asideOf } from './Movable.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  /** The clearing of the battle, and where it is on the map. */
  id: ClearingId;
  at: Point;
}

/** While you choose what takes the hits: a target on each of your pieces there, to click (Law 4.3.6). */
export function HitPieces({ view, names, id, at }: Props) {
  const { decision, draft } = useAsked();
  const stage = decision?.kind === 'battle.hits' ? stageOf(decision, draft) : null;
  const clearing = view.clearings.find((c) => c.id === id);
  if (stage?.at !== 'spread' || !clearing) return null;

  const target = (subject: Subject, spot: Point | undefined, size: number, nth: number | null) => {
    const entry = stage.spread.find((s) => s.thing === thingOf(subject));
    return entry && spot ? (
      <Target key={`${spot.x} ${spot.y}`} label={spreadLabel(entry, names)} {...{ entry, spot, size, nth }} />
    ) : null;
  };
  const armies = armiesOf(view);
  const apart = besideFirst(standingIn(view, clearing), armies);
  const ranks = ranksOf(standingIn(view, clearing), armies);
  // Rings of figures side by side only just touch.
  const size = FIGURE * 2 - (apart.size > 0 ? 8 : 0);
  const tokens = grouped(clearing.tokens);
  const inRow = tokenSpots(tokens);
  const slots = slotSpots(clearing.slots);
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      {armies.flatMap((seat) => {
        const [spot, others] = [spotFor(seat, armies), apart.get(seat)];
        const at = (x: number, nth: number | null) =>
          target({ type: 'warrior', seat }, { x: spot.x + x, y: spot.y }, size, nth);
        const champion = championIn(view, seat, id);
        if (!champion) return others ? [0, ...others].map(at) : [at(middleOf(ranks.get(seat)), null)];
        const first = { type: 'piece', seat, kind: 'warrior', name: champion } as const;
        const rest = middleOfRest(ranks.get(seat));
        // The one with a name of its own is hit last, and drawn on top of the others.
        if (others) return [...others.map(at), target(first, spot, size, 0)];
        if (rest !== null) return [at(rest, null), target(first, spot, size, 0)];
        // The others stand close behind, so theirs goes around their number.
        const theirs = { x: spot.x + asideOf(crowdLean(spot.x)), y: spot.y + FIGURE };
        return [
          target({ type: 'warrior', seat }, theirs, FIGURE, null),
          target(first, { x: spot.x, y: spot.y - FIGURE / 2 }, FIGURE, 0),
        ];
      })}
      {tokens.map(({ seat, name }, i) =>
        target({ type: 'piece', seat, kind: 'token', name }, inRow[i], TOKEN, null),
      )}
      {clearing.buildings.map(({ seat, name }, i) => {
        const same = clearing.buildings.slice(0, i).filter((b) => b.seat === seat && b.name === name);
        return target({ type: 'piece', seat, kind: 'building', name }, slots[i], SLOT, same.length);
      })}
    </g>
  );
}

interface TargetProps {
  entry: Spread;
  label: string;
  spot: Point;
  size: number;
  /** Which of several that lie side by side, or null for a stack that shows one figure. */
  nth: number | null;
}
function Target({ entry, label, spot, size, nth }: TargetProps) {
  const isHit = nth === null ? entry.value > 0 : nth < entry.value;
  const isStack = nth === null && entry.max > 1;
  const onHit = () =>
    gesture(
      isHit && !isStack ? { type: 'add', key: entry.key, by: -1 } : { type: 'thing', thing: entry.thing },
    );
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onHit();
  };
  const half = size / 2;
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      role="button"
      tabIndex={0}
      aria-pressed={isHit}
      aria-label={isStack ? `${label}: ${entry.value} of ${entry.max} take a hit` : `${label}: takes a hit`}
      data-hit-piece={entry.thing}
      transform={`translate(${spot.x} ${spot.y})`}
      className="cursor-pointer outline-none group"
      onClick={onHit}
      onKeyDown={onKeyDown}
    >
      <circle r={half + 5} fill="transparent" stroke="#ffffff" strokeWidth={9} />
      <circle
        r={half + 5}
        fill={isHit ? '#b3261e55' : 'transparent'}
        stroke={isHit ? '#b3261e' : 'var(--color-can)'}
        strokeWidth={4}
        className="group-focus-visible:[stroke-dasharray:6_4]"
      />
      {isHit && !isStack && (
        <path
          d={`M${-half} ${-half}L${half} ${half}M${half} ${-half}L${-half} ${half}`}
          stroke="#b3261e"
          strokeWidth={6}
        />
      )}
      {isHit && isStack && (
        <g transform={`translate(${half} ${-half})`}>
          <circle r={12} fill="#b3261e" stroke="#ffffff" strokeWidth={2.5} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={700} fill="#ffffff">
            {entry.value}
          </text>
        </g>
      )}
    </g>
  );
}
