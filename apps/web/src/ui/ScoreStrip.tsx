import type { PlayerView, Seat, SeatView } from '@root/engine';
import { seatSpot } from '../lib/drop.ts';
import { goalOf, isScoring } from '../lib/goal.ts';
import { toggleZoom, useZoom } from '../lib/mapZoom.ts';
import { count, type Names } from '../lib/names.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  view: PlayerView;
  names: Names;
  onOpen: (seat: Seat) => void;
}

/** Who has how much and who has to act, in one row above the map of a phone. */
export function ScoreStrip({ view, names, onOpen }: Props) {
  return (
    <div className="flex gap-1 [grid-area:scores] lg:hidden">
      <ul aria-label="Scores" className="flex min-w-0 flex-1 gap-1">
        {view.seats.map((seat) => (
          <li key={seat.seat} className="min-w-0 flex-1">
            <Score {...{ seat, view, names, onOpen }} />
          </li>
        ))}
      </ul>
      <ZoomButton />
    </div>
  );
}

/** For whoever can't pinch. It is up here because on the map it would cover a clearing. */
function ZoomButton() {
  const isLarge = useZoom((s) => s.zoom > 1);
  return (
    <button
      type="button"
      aria-label="Enlarge the map"
      aria-pressed={isLarge}
      className={`grid min-h-11 w-9 shrink-0 cursor-pointer place-content-center rounded-md border-2 ${
        isLarge ? 'border-ink bg-ink text-panel' : 'border-line bg-panel'
      }`}
      onClick={toggleZoom}
    >
      <svg
        viewBox="0 0 20 20"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden="true"
      >
        <circle cx={8.5} cy={8.5} r={6} />
        <path d={`M13 13l5 5M5.5 8.5h6${isLarge ? '' : 'M8.5 5.5v6'}`} />
      </svg>
    </button>
  );
}

function Score({ seat, view, names, onOpen }: Props & { seat: SeatView }) {
  const drop = useDrop(seatSpot(seat.seat));
  const goal = isScoring(seat) ? null : goalOf(seat, view, names);
  const isAwaited = view.waitingOn.some((w) => w.seat === seat.seat);
  const name = names.seat(seat.seat);
  const score = goal ? `${goal.short} ${goal.progress}` : count(seat.score, 'point');
  return (
    <button
      {...drop}
      type="button"
      aria-label={[name, score, `${seat.handCount} in hand`, isAwaited && 'deciding']
        .filter(Boolean)
        .join(', ')}
      className={`grid min-h-11 w-full cursor-pointer content-center justify-items-center gap-0.5 rounded-md border-2 bg-panel px-0.5 leading-none ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
      onClick={() => onOpen(seat.seat)}
    >
      <span className="flex max-w-full items-center gap-1">
        <PlayerMark faction={seat.faction} className="size-6" />
        <strong className={goal ? 'text-xs' : 'text-lg leading-none tabular-nums'}>
          {goal ? goal.progress || goal.short : seat.score}
        </strong>
      </span>
      <span className="max-w-full truncate text-[0.6875rem] leading-tight text-muted">
        {seat.seat === view.you ? 'You' : name}
      </span>
    </button>
  );
}
