import type { PlayerView } from '@root/engine';
import { goalOf } from '../lib/goal.ts';
import type { Names } from '../lib/names.ts';
import { PlayerMark } from './PlayerMark.tsx';

/** Along the edge of the map, as printed on it. In words, every player's score is in their own panel. */
export function ScoreTrack({ view, names }: { view: PlayerView; names: Names }) {
  const scoring = view.seats.filter((seat) => !goalOf(seat, view, names));
  return (
    <ol
      aria-hidden="true"
      data-score-track=""
      className="relative flex h-6 border-t-2 px-1.5 border-track-edge bg-track text-[0.625rem] text-track-ink max-lg:hidden"
    >
      {Array.from({ length: view.targetScore + 1 }, (_, points) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the track
          key={points}
          className={`relative grid flex-1 place-content-center border-r border-track-edge/40 last:border-0 ${
            points % 10 === 0 ? 'bg-track-ten text-xs font-bold' : ''
          }`}
        >
          {points}
          {scoring
            .filter(({ score }) => Math.min(view.targetScore, score) === points)
            .map(({ seat, faction }, i) => (
              <span
                key={seat}
                title={`${names.seat(seat)}: ${points}`}
                className="absolute left-1/2 drop-shadow-sm"
                style={{ bottom: 5 + i * 13, translate: `calc(-50% + ${(i % 2) * 6 - 3}px)`, zIndex: 9 - i }}
              >
                <PlayerMark faction={faction} className="size-6" />
              </span>
            ))}
        </li>
      ))}
    </ol>
  );
}
