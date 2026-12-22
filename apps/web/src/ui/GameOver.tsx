import type { PlayerView } from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import { useState } from 'react';
import { pointsBySource, wonBy } from '../lib/ending.ts';
import { join, type Names, playerName } from '../lib/names.ts';
import { goToNext, playAgain } from '../lib/nextGame.ts';
import { lookBack } from '../lib/replay.ts';
import { navigate } from '../lib/router.ts';
import { useRoom } from '../lib/store.ts';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  room: RoomState;
  view: PlayerView;
  names: Names;
  /** All of it, from the first turn. */
  log: PublicLogEntry[];
}

/** Who won and how, and where everybody's points came from. */
export function GameOver({ room, view, names, log }: Props) {
  const [isGoing, setGoing] = useState(false);
  const isLive = useRoom((s) => s.status === 'live');
  const going = isGoing || !isLive;
  const go = (where: () => Promise<void>) => () => {
    setGoing(true);
    where().finally(() => setGoing(false));
  };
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
      {room.next && (
        <p role="status" className="text-sm font-medium">
          {room.next.by === room.you ? 'You have' : `${playerName(room, room.next.by)} has`} opened a room for
          another game.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {room.next ? (
          <button type="button" className="btn btn-main" disabled={going} onClick={go(goToNext)}>
            {room.you === null ? 'Go to the next game' : 'Join the next game'}
          </button>
        ) : (
          room.you !== null &&
          !room.readOnly && (
            <button type="button" className="btn btn-main" disabled={going} onClick={go(playAgain)}>
              Play again
            </button>
          )
        )}
        <button type="button" className="btn" onClick={() => lookBack(0, true)}>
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
