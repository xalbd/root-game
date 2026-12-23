import type { FactionId, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { goalOf } from '../lib/goal.ts';
import type { Names } from '../lib/names.ts';
import { FigureShape } from './PlayerMark.tsx';

/** Along the edge of the map, as printed on it. In words, every player's score is in their own panel. */
export function ScoreTrack({ view, names }: { view: PlayerView; names: Names }) {
  const scoring = view.seats.filter((seat) => !goalOf(seat, view, names));
  return (
    <ol
      aria-hidden="true"
      data-score-track=""
      className="relative flex h-6 border-t-2 px-1.5 border-track-edge bg-track-space text-[0.6875rem] font-semibold text-track-ink max-lg:hidden"
    >
      {Array.from({ length: view.targetScore + 1 }, (_, points) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the track
          key={points}
          className={`relative grid flex-1 place-content-center border-r border-track-edge last:border-0 ${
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
                className="absolute left-1/2"
                style={{ bottom: -1 + i * 13, translate: `calc(-50% + ${(i % 2) * 5}px)`, zIndex: 9 - i }}
              >
                <ScoreMarker faction={faction} />
              </span>
            ))}
        </li>
      ))}
    </ol>
  );
}

/** A square of cardboard, as in the box. */
const ScoreMarker = ({ faction }: { faction: FactionId }) => (
  <span
    className="grid size-6 place-content-center rounded-sm border border-white shadow-[0_2px_0_#0008]"
    style={{ background: `var(--color-tile-${factionUi(faction).color})` }}
  >
    <svg viewBox="-1.15 -1.15 2.3 2.3" className="size-4.5" aria-hidden="true">
      <FigureShape faction={faction} onTile />
    </svg>
  </span>
);
