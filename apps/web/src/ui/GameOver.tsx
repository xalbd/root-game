import type { PlayerView, Seat, SeatView } from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import { useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { pointsBySource, resultOf, wonBy } from '../lib/ending.ts';
import { isScoring } from '../lib/goal.ts';
import { join, type Names, playerName } from '../lib/names.ts';
import { goToNext, playAgain } from '../lib/nextGame.ts';
import { lookBack } from '../lib/replay.ts';
import { navigate } from '../lib/router.ts';
import { useRoom } from '../lib/store.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { Portrait } from './Portrait.tsx';

interface Props {
  room: RoomState;
  view: PlayerView;
  names: Names;
  /** All of it, from the first turn. */
  log: PublicLogEntry[];
}

/** With more players than this, each has one line, so that all of them fit. */
const ROOMY = 4;

/** Who won and how, and where everybody's points came from. */
export function GameOver({ room, view, names, log }: Props) {
  const [isGoing, setGoing] = useState(false);
  /** Whose sources of points are all shown. */
  const [open, setOpen] = useState<Seat | null>(null);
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
    <div className="grid content-start gap-3 lg:gap-2 lg:[@media(max-height:50rem)]:gap-1">
      <div className="flex items-center gap-2">
        {standings
          .filter((s) => view.winners.includes(s.seat))
          .map((s) => (
            <Portrait
              key={s.seat}
              faction={s.faction}
              className="size-16 lg:[@media(max-height:50rem)]:size-11"
            />
          ))}
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <h3 tabIndex={-1} className="font-heading text-2xl leading-tight outline-none">
            {/* Two names need the line for themselves. */}
            {join(view.winners.map(names.seat))} won{view.winners.length === 1 && ' the game'}
          </h3>
          <p className="text-sm text-muted">{wonBy(view, names)}</p>
        </div>
      </div>
      {room.next && (
        <p role="status" className="text-sm font-medium lg:[@media(max-height:50rem)]:sr-only">
          {room.next.by === room.you ? 'You have' : `${playerName(room, room.next.by)} has`} opened a room for
          another game.
        </p>
      )}
      <div className="flex flex-wrap gap-2 lg:gap-1 lg:*:px-2">
        {room.next ? (
          <button type="button" className="btn btn-main" disabled={going} onClick={go(goToNext)}>
            {room.you === null ? 'Go to the next game' : 'Join next game'}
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
          Replay
        </button>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          Start page
        </button>
      </div>
      <ol className="grid gap-2.5 lg:gap-1 lg:[@media(max-height:50rem)]:gap-0.5">
        {standings.map((s) => (
          <Standing
            key={s.seat}
            {...{ seat: s, view, names, log }}
            short={!!room.next || standings.length > ROOMY || (open !== null && open !== s.seat)}
            isOpen={open === s.seat}
            onToggle={() => setOpen(open === s.seat ? null : s.seat)}
          />
        ))}
      </ol>
    </div>
  );
}

function Standing({
  seat,
  view,
  names,
  log,
  short,
  isOpen,
  onToggle,
}: Pick<Props, 'view' | 'names' | 'log'> & {
  seat: SeatView;
  short: boolean;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const sources = pointsBySource(log, seat.seat);
  const name = names.seat(seat.seat);
  return (
    <li className="flex items-start gap-2.5">
      <PlayerMark faction={seat.faction} className="size-9 lg:size-8" />
      <div className="relative min-w-0 flex-1">
        <p className="pr-6 lg:leading-tight">
          {name}: <strong className="tabular-nums">{resultOf(seat, view, names)}</strong>
        </p>
        {/* Whoever plays for dominance has no score any more (Law 3.3.1). */}
        {isScoring(seat) && (
          <Bar sources={sources} color={factionUi(seat.faction).color} full={view.targetScore} />
        )}
        <Sources {...{ sources, short, isOpen }} isOver={!isScoring(seat)} />
        {sources.length > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`All points of ${name}`}
            title={isOpen ? 'Show less' : 'Show where all points came from'}
            className="absolute inset-0 cursor-pointer rounded-sm text-right leading-none hover:bg-ink/5"
            onClick={onToggle}
          >
            <span aria-hidden="true" className="absolute top-0.5 right-1 text-sm">
              {isOpen ? '▴' : '▾'}
            </span>
          </button>
        )}
      </div>
    </li>
  );
}

/** As long as the points a player has, out of what it takes to win, with a part for each source. */
function Bar({
  sources,
  color,
  full,
}: {
  sources: ReturnType<typeof pointsBySource>;
  color: string;
  full: number;
}) {
  const gained = sources.filter(({ points }) => points > 0);
  const total = gained.reduce((n, { points }) => n + points, 0);
  // Points that were lost again make every part shorter.
  const kept = Math.max(
    0,
    sources.reduce((n, { points }) => n + points, 0),
  );
  return (
    <div
      aria-hidden="true"
      className="mt-0.5 flex h-1.5 gap-px rounded-xs bg-line lg:[@media(max-height:50rem)]:hidden"
    >
      {gained.map(({ source, points }) => (
        <span
          key={source}
          title={`${source}: ${points}`}
          className="first:rounded-l-xs last:rounded-r-xs"
          style={{
            width: `${(100 * points * kept) / (total * Math.max(full, kept))}%`,
            background: `var(--color-wooden-${color})`,
          }}
        />
      ))}
    </div>
  );
}

/** "Building a sawmill 7, crafting an item 4" */
function Sources({
  sources,
  short,
  isOpen,
  isOver,
}: {
  sources: ReturnType<typeof pointsBySource>;
  short: boolean;
  isOpen: boolean;
  /** They gave up their score to win another way. */
  isOver: boolean;
}) {
  const parts = sources
    .filter(({ points }) => points !== 0)
    .map(({ source, points }) => `${source} ${points > 0 ? points : `−${-points}`}`)
    .join(', ');
  if (!parts) return null;
  const all = isOver ? `Points until then: ${parts}` : parts[0]?.toUpperCase() + parts.slice(1);
  return (
    // The most points come first. Everyone's score has to fit beside the map, so the rest shows after a click.
    <p
      className={`text-xs leading-snug text-muted ${
        isOpen
          ? ''
          : short
            ? 'lg:line-clamp-1'
            : 'lg:line-clamp-2 lg:[@media(max-height:50rem)]:line-clamp-1 lg:[@media(min-height:56rem)]:line-clamp-3'
      }`}
    >
      {all}
    </p>
  );
}
