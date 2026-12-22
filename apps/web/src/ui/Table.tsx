import { type ClearingId, getMap, type PlayerView } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Marks, marksFor, noMarks } from '../lib/choose.ts';
import { activeBattle, groupLog } from '../lib/log.ts';
import { makeNames, type Names } from '../lib/names.ts';
import { gesture, stopWatching, useRoom } from '../lib/store.ts';
import { headline } from '../lib/waiting.ts';
import { Actions } from './Actions.tsx';
import { Banner } from './Banner.tsx';
import { BattlePrompt } from './BattlePrompt.tsx';
import { Board } from './Board.tsx';
import { GameOver } from './GameOver.tsx';
import { Hand } from './Hand.tsx';
import { PersonalLink, RoomLink } from './Links.tsx';
import { Log } from './Log.tsx';
import { MapTable } from './MapTable.tsx';
import { canRejoin, RejoinPrompt, RejoinWaiting } from './Rejoin.tsx';
import { SeatCard } from './SeatCard.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';
import { UndoButton, UndoHelp, UndoRequest } from './Undo.tsx';
import { useKeepFocus } from './useKeepFocus.ts';

export function Table({ room, view }: { room: RoomState; view: PlayerView }) {
  const { log, draft, status, busy } = useRoom();
  const disabled = busy || status !== 'live' || room.readOnly;
  const names = useMemo(
    () =>
      makeNames(
        room.players,
        view.seats.map((s) => s.faction),
        view.mapId,
      ),
    [room.players, view.seats, view.mapId],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') gesture({ type: 'cancel' });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const groups = useMemo(() => groupLog(log, names), [log, names]);
  const battle = useMemo(() => activeBattle(log), [log]);
  const decision = view.decisions[0];
  const head = headline(view, room.status, names);
  const inBattle = battle && decision?.kind.startsWith('battle.');
  const marks = decision && !inBattle ? marksFor(decision, draft) : noMarks;
  const dock = useRef<HTMLDivElement>(null);
  useKeepFocus(dock, `${decision?.id} ${draft.look} ${draft.steps.length}`);

  return (
    <div className="table-grid mx-auto grid min-h-dvh max-w-[120rem] content-start gap-3 p-2 lg:p-3">
      <TopBar room={room} />
      <div className="grid gap-2 [grid-area:banner] max-lg:sticky max-lg:top-0 max-lg:z-10">
        <Banner headline={head} />
        {room.rejoin.mine && <RejoinWaiting room={room} request={room.rejoin.mine} />}
        <RejoinPrompt room={room} disabled={disabled} />
        {room.undo.request && (
          <UndoRequest
            request={room.undo.request}
            you={view.you}
            seats={view.seats.map((s) => s.seat)}
            names={names}
            disabled={disabled}
          />
        )}
        {status === 'waiting' && (
          <p className="rounded-lg border-2 border-ink bg-panel px-4 py-2 text-sm font-medium">
            Connection lost, so this may be out of date. You can choose again once it is back.
          </p>
        )}
        <Notice />
      </div>
      <ol
        aria-label="Players in turn order"
        className="grid grid-cols-2 content-start gap-2 [grid-area:seats] lg:grid-cols-1 lg:gap-3"
      >
        {view.seats.map((s) => (
          <SeatCard
            key={s.seat}
            seat={s}
            name={names.seat(s.seat)}
            target={view.targetScore}
            connected={room.players.find((p) => p.seat === s.seat)?.connected ?? false}
            isYou={s.seat === view.you}
            isTurn={s.seat === view.turn.seat && view.winners.length === 0}
            isAwaited={view.waitingOn.some((w) => w.seat === s.seat)}
          />
        ))}
      </ol>
      <MapPanel
        view={view}
        names={names}
        marks={marks}
        battleAt={battle?.at ?? null}
        active={!!decision && !inBattle && !room.readOnly}
      />
      <div ref={dock} className="grid gap-3 [grid-area:dock] lg:grid-cols-[3fr_2fr]">
        <section
          aria-label="Your actions"
          className="panel flex min-w-0 flex-col justify-between gap-3 p-3 lg:flex-row"
        >
          <div className="min-w-0 flex-1">
            {view.winners.length > 0 ? (
              <GameOver view={view} names={names} />
            ) : decision && inBattle ? (
              <BattlePrompt {...{ decision, battle, view, names, disabled }} onGesture={gesture} />
            ) : decision ? (
              <Actions {...{ decision, draft, names, disabled }} onGesture={gesture} />
            ) : (
              <p tabIndex={-1} className="text-muted outline-none">
                {view.you === null ? 'You are watching this game.' : 'Nothing for you to do right now.'}
              </p>
            )}
          </div>
          {view.you !== null && view.winners.length === 0 && (
            <div className="flex items-center gap-2 lg:max-w-40 lg:flex-col lg:items-end lg:text-right">
              <UndoButton undo={room.undo} version={room.version} disabled={disabled} />
              <UndoHelp undo={room.undo} />
            </div>
          )}
        </section>
        {view.you === null ? (
          <Watching room={room} view={view} />
        ) : (
          <Hand cards={view.hand} {...{ decision, disabled }} onGesture={gesture} />
        )}
      </div>
      <div className="grid min-h-0 [grid-area:log]">
        <Log groups={groups} seats={view.seats} />
      </div>
    </div>
  );
}

function TopBar({ room }: { room: RoomState }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 [grid-area:top]">
      <h1 className="text-sm">
        <strong>Root</strong> <span className="max-sm:hidden">practice game, </span>room{' '}
        <strong className="tracking-wider">{room.code}</strong>
      </h1>
      <div className="flex items-center gap-3">
        <ConnectionStatus />
        <button type="button" className="btn" popoverTarget="links">
          Links
        </button>
        <div
          id="links"
          popover="auto"
          className="panel fixed inset-auto top-14 right-3 w-80 max-w-[90vw] p-4 text-ink shadow-lg"
        >
          <div className="grid gap-4">
            <RoomLink code={room.code} />
            {room.you !== null && <PersonalLink code={room.code} />}
          </div>
        </div>
      </div>
    </header>
  );
}

interface MapPanelProps {
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  active: boolean;
}

function MapPanel({ view, names, marks, battleAt, active }: MapPanelProps) {
  const [asText, setAsText] = useState(false);
  return (
    <section
      aria-label="Map"
      className="panel relative grid min-h-0 content-start overflow-hidden [grid-area:map]"
    >
      {asText ? (
        <MapTable view={view} names={names} />
      ) : (
        <div className="lg:absolute lg:inset-0">
          <Board
            map={getMap(view.mapId)}
            onClearing={(clearing) => gesture({ type: 'clearing', clearing })}
            {...{ view, names, marks, battleAt, active }}
          />
        </div>
      )}
      <button
        type="button"
        className={`btn m-1.5 ${asText ? 'w-fit' : 'absolute bottom-0 max-lg:left-1/2 max-lg:-translate-x-1/2 max-lg:m-0.5 lg:right-0'}`}
        onClick={() => setAsText(!asText)}
      >
        {asText ? 'As map' : 'As text'}
      </button>
    </section>
  );
}

function Watching({ room, view }: { room: RoomState; view: PlayerView }) {
  return (
    <section className="panel p-3 text-sm text-muted">
      <p>Hands are hidden from you, and players can't tell what you are looking at.</p>
      <p className="mt-1">
        Deck: {view.deckCount}. Discard pile: {view.discard.length}.
      </p>
      {canRejoin(room) && (
        <button type="button" className="btn mt-2" onClick={stopWatching}>
          Rejoin as a player
        </button>
      )}
    </section>
  );
}
