import type { PlayerView, Seat, SeatView } from '@root/engine';
import { seatSpot } from '../lib/drop.ts';
import { goalOf, isScoring } from '../lib/goal.ts';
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
    <ul aria-label="Scores" className="flex gap-1 [grid-area:scores] lg:hidden">
      {view.seats.map((seat) => (
        <li key={seat.seat} className="min-w-0 flex-1">
          <Score {...{ seat, view, names, onOpen }} />
        </li>
      ))}
    </ul>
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
      className={`flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 bg-panel px-1 ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
      onClick={() => onOpen(seat.seat)}
    >
      <PlayerMark faction={seat.faction} className="size-7" />
      <span className="min-w-0 text-left leading-none">
        <strong className={goal ? 'block text-xs' : 'text-lg tabular-nums'}>
          {goal ? goal.progress || goal.short : seat.score}
        </strong>
        <span className="block truncate text-[0.6875rem] text-muted">
          {seat.seat === view.you ? 'You' : name}
        </span>
      </span>
    </button>
  );
}
