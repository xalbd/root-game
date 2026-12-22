import type { PlayerView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { pointsBySource, wonBy } from '../lib/ending.ts';
import { join, type Names } from '../lib/names.ts';
import { lookBack } from '../lib/replay.ts';
import { navigate } from '../lib/router.ts';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  /** All of it, from the first turn. */
  log: PublicLogEntry[];
}

/** Who won and how, and where everybody's points came from. */
export function GameOver({ view, names, log }: Props) {
  const standings = view.seats.toSorted(
    (a, b) =>
      Number(view.winners.includes(b.seat)) - Number(view.winners.includes(a.seat)) || b.score - a.score,
  );
  return (
    <div className="grid content-start gap-3">
      <div>
        <h3 tabIndex={-1} className="font-heading text-2xl leading-tight outline-none">
          {join(view.winners.map(names.seat))} won the game
        </h3>
        <p className="text-sm text-muted">{wonBy(view, names)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => lookBack(0, true)}>
          Watch the whole game
        </button>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          Start page
        </button>
      </div>
      <ol className="grid gap-2.5">
        {standings.map(({ seat, faction, score }) => (
          <li key={seat} className="flex items-start gap-2.5">
            <PlayerMark faction={faction} className="size-9" />
            <div className="min-w-0">
              <p>
                {names.seat(seat)}: <strong className="tabular-nums">{score}</strong>
                {view.winners.includes(seat) && ' (winner)'}
              </p>
              <Sources sources={pointsBySource(log, seat)} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** "Building a sawmill 7, crafting an item 4" */
function Sources({ sources }: { sources: ReturnType<typeof pointsBySource> }) {
  const parts = sources
    .filter(({ points }) => points !== 0)
    .map(({ source, points }) => `${source} ${points > 0 ? points : `−${-points}`}`)
    .join(', ');
  if (!parts) return null;
  return <p className="text-xs leading-snug text-muted">{parts[0]?.toUpperCase() + parts.slice(1)}</p>;
}
