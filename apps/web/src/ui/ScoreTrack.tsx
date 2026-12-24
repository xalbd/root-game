import type { FactionId, PlayerView, SeatView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { goalOf } from '../lib/goal.ts';
import type { Names } from '../lib/names.ts';
import { FigureShape } from './PlayerMark.tsx';

/** Along the edge of the map, as printed on it. In words, every player's score is in their own panel. */
export function ScoreTrack({ view, names }: { view: PlayerView; names: Names }) {
  const scoring = view.seats.filter((seat) => !goalOf(seat, view, names));
  const spaces = view.targetScore + 1;
  const spaceOf = ({ score }: SeatView) => Math.max(0, Math.min(view.targetScore, score));
  return (
    <div
      aria-hidden="true"
      data-score-track=""
      className="border-t-2 border-track-edge bg-track-space px-1.5 text-[0.8125rem] font-semibold text-track-ink select-none max-lg:hidden"
    >
      <div className="relative">
        <ol className="flex h-5.5">
          {Array.from({ length: spaces }, (_, points) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the track
              key={points}
              className={`grid min-w-0 flex-1 place-content-center border-r border-track-edge last:border-0 ${
                points % 10 === 0 ? 'bg-track-ten text-sm font-bold' : ''
              }`}
            >
              {points}
            </li>
          ))}
        </ol>
        {scoring.map((seat) => {
          const points = spaceOf(seat);
          const same = scoring.filter((s) => spaceOf(s) === points);
          const i = same.indexOf(seat);
          // Everyone's face stays in sight.
          const step = same.length > 3 ? 17 : 21;
          return (
            <span
              key={seat.seat}
              title={`${names.seat(seat.seat)}: ${seat.score}`}
              className="score-marker absolute"
              style={{
                left: `${((points + 0.5) / spaces) * 100}%`,
                bottom: -2 + i * step,
                translate: `calc(-50% + ${(i % 2) * 3}px)`,
                zIndex: 9 - i,
              }}
            >
              <ScoreMarker faction={seat.faction} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** A square of cardboard, as in the box. The printed laurels are left out: this small, they hide whose it is. */
const ScoreMarker = ({ faction }: { faction: FactionId }) => (
  <span
    className="grid size-6.5 place-content-center rounded-sm border border-white shadow-[0_2px_0_#0008]"
    style={{ background: `var(--color-tile-${factionUi(faction).color})` }}
  >
    <svg viewBox="-1.15 -1.15 2.3 2.3" className="size-5" aria-hidden="true">
      <FigureShape faction={faction} onTile />
    </svg>
  </span>
);
