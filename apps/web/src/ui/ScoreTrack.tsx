import type { FactionId, PlayerView, SeatView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { isScoring } from '../lib/goal.ts';
import type { Names } from '../lib/names.ts';
import { FigureShape } from './PlayerMark.tsx';

/** Along the edge of the map, as printed on it. In words, every player's score is in their own panel. */
export function ScoreTrack({ view, names }: { view: PlayerView; names: Names }) {
  const scoring = view.seats.filter(isScoring);
  const spaces = view.targetScore + 1;
  const hires = (points: number) => view.hiring?.markers.includes(points) ?? false;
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
              data-hires={hires(points) || undefined}
              title={hires(points) ? 'Whoever gets here first hires somebody' : undefined}
              className={`grid min-w-0 flex-1 place-content-center border-r border-track-edge last:border-0 ${
                points % 10 === 0 ? 'bg-track-ten text-sm font-bold' : ''
              }`}
            >
              {hires(points) ? <HirelingMarker points={points} /> : points}
            </li>
          ))}
        </ol>
        {scoring.map((seat) => {
          const points = spaceOf(seat);
          const same = scoring.filter((s) => spaceOf(s) === points);
          const { right, up, isSmall } = pileSpot(same.indexOf(seat), same.length);
          const isLast = points === view.targetScore;
          return (
            <span
              key={seat.seat}
              title={`${names.seat(seat.seat)}: ${seat.score}`}
              className={`score-marker absolute ${isSmall ? 'origin-bottom scale-68' : ''}`}
              style={{
                left: `${((points + 0.5) / spaces) * 100}%`,
                bottom: up,
                translate: `calc(-50% + ${isLast ? -right : right}px)`,
                zIndex: 9 - same.indexOf(seat),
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

/** Where the marker lies that is the nth of several on one space. Everyone's face stays in sight. */
function pileSpot(n: number, of: number) {
  // Five or six would reach into the clearing above, so they are smaller and lie in pairs.
  if (of > 4) return { right: n % 2 ? 9 : -9, up: -2 + Math.floor(n / 2) * 18, isSmall: true };
  return { right: (n % 2) * 3, up: -2 + n * (of > 3 ? 17 : 21), isSmall: false };
}

/** The marker that lies on this space until somebody's score gets there (Law 22.1.1). */
const HirelingMarker = ({ points }: { points: number }) => (
  <span className="grid size-5 place-content-center rounded-full border border-[#2c1a10] bg-[#8a3b1e] font-bold text-white shadow-[0_1px_0_#0008]">
    {points}
  </span>
);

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
