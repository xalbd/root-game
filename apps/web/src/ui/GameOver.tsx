import type { PlayerView } from '@root/engine';
import { join, type Names } from '../lib/names.ts';
import { lookBack } from '../lib/replay.ts';
import { navigate } from '../lib/router.ts';
import { PlayerMark } from './PlayerMark.tsx';

export function GameOver({ view, names }: { view: PlayerView; names: Names }) {
  const standings = view.seats.toSorted(
    (a, b) =>
      Number(view.winners.includes(b.seat)) - Number(view.winners.includes(a.seat)) || b.score - a.score,
  );
  return (
    <div className="grid content-start gap-3">
      <h3 tabIndex={-1} className="text-lg font-bold outline-none">
        {join(view.winners.map(names.seat))} won the game
      </h3>
      <ol className="flex flex-wrap gap-x-6 gap-y-2">
        {standings.map(({ seat, faction, score }) => (
          <li key={seat} className="flex items-center gap-2">
            <PlayerMark faction={faction} />
            <span>
              {names.seat(seat)}: <strong className="tabular-nums">{score}</strong>
              {view.winners.includes(seat) && ' (winner)'}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => lookBack(0, true)}>
          Watch the whole game
        </button>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          Back to the start page
        </button>
      </div>
    </div>
  );
}
