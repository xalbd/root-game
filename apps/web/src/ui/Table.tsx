import type { PlayerView, Seat } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { useEffect, useMemo, useRef } from 'react';
import { marksFor, mentions, noMarks, type Thing } from '../lib/choose.ts';
import { closeDetail, closeDetails, toggleDetail, useDetails } from '../lib/details.ts';
import { groupLog, isSettingUp } from '../lib/log.ts';
import { makeNames } from '../lib/names.ts';
import { gesture, stopWatching, useRoom } from '../lib/store.ts';
import { headline } from '../lib/waiting.ts';
import { warningFor } from '../lib/warning.ts';
import { Actions } from './Actions.tsx';
import { Banner } from './Banner.tsx';
import { BattleSummary } from './BattleSummary.tsx';
import { CardMotions } from './CardMotions.tsx';
import { GameOver } from './GameOver.tsx';
import { HeldThing } from './HeldThing.tsx';
import { Inspector } from './Inspector.tsx';
import { PersonalLink, RoomLink } from './Links.tsx';
import { Log } from './Log.tsx';
import { MapPanel } from './MapPanel.tsx';
import { NotifySetting } from './NotifySetting.tsx';
import { OwnCards } from './OwnCards.tsx';
import { Recap } from './Recap.tsx';
import { canRejoin, RejoinPrompt, RejoinWaiting } from './Rejoin.tsx';
import { SeatCard } from './SeatCard.tsx';
import { ShownHands } from './ShownHands.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';
import { Supplies } from './Supplies.tsx';
import { UndoButton, UndoRequest } from './Undo.tsx';
import { useKeepFocus } from './useKeepFocus.ts';

const onThing = (thing: Thing) => gesture({ type: 'thing', thing });

export function Table({ room, view }: { room: RoomState; view: PlayerView }) {
  const { log, draft, status, busy } = useRoom();
  const disabled = busy || status !== 'live' || room.readOnly;
  const names = useMemo(
    () =>
      makeNames(
        room.players,
        view.seats.map((s) => s.faction),
        view.mapId,
        view.seats.flatMap((s) => s.items),
      ),
    [room.players, view.seats, view.mapId],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (useDetails.getState().open.length > 0) closeDetail();
      else gesture({ type: 'cancel' });
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      closeDetails();
    };
  }, []);

  const groups = useMemo(() => groupLog(log, names), [log, names]);
  const settingUp = useMemo(() => isSettingUp(log), [log]);
  const seats = useMemo(() => view.seats.map((s) => s.seat), [view.seats]);
  const isReading = useDetails((s) => s.open.length > 0);
  const decision = view.decisions[0];
  const marks = decision ? marksFor(decision, draft) : noMarks;
  const dock = useRef<HTMLDivElement>(null);
  useKeepFocus(dock, `${decision?.id} ${draft.look} ${draft.steps.length} ${draft.amount}`);
  const isConnected = (seat: Seat) => room.players.find((p) => p.seat === seat)?.connected ?? false;
  const warning = warningFor(view.seats.find((s) => s.seat === decision?.seat));

  const undo = view.you !== null && (
    <UndoButton undo={room.undo} version={room.version} disabled={disabled} />
  );

  return (
    <div data-version={room.version} className="table-grid mx-auto max-w-[120rem] gap-2 p-2 lg:p-2.5">
      <TopBar room={room} />
      <div className="grid gap-2 [grid-area:banner] max-lg:sticky max-lg:top-0 max-lg:z-10">
        <Banner
          headline={headline(view, room.status, names, settingUp)}
          turn={settingUp ? null : view.turn}
        />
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
      <ShownHands code={room.code} log={log} you={view.you} names={names} />
      <ol
        aria-label="Players in turn order"
        className="relative grid min-h-0 grid-cols-2 content-start gap-1.5 [grid-area:seats] lg:grid-cols-1 lg:overflow-y-auto"
      >
        {view.seats.map((s) => (
          <SeatCard
            key={s.seat}
            seat={s}
            {...{ view, names, settingUp }}
            connected={isConnected(s.seat)}
            onOpen={() => toggleDetail({ type: 'seat', seat: s.seat })}
            onCard={(card) => toggleDetail({ type: 'card', card })}
          />
        ))}
      </ol>
      <MapPanel
        {...{ view, names, marks, onThing }}
        battleAt={view.battle?.at ?? null}
        active={!!decision && !room.readOnly}
      />
      <div
        ref={dock}
        className="max-lg:contents lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:gap-2 lg:[grid-area:dock]"
      >
        <section
          aria-label="Your actions"
          className="panel relative grid min-h-0 min-w-0 content-start gap-2 overflow-y-auto p-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:max-h-[45dvh] max-lg:border-ink"
        >
          {view.battle && <BattleSummary battle={view.battle} view={view} names={names} />}
          {view.winners.length > 0 ? (
            <GameOver view={view} names={names} />
          ) : decision ? (
            <Actions {...{ decision, draft, names, warning, disabled, undo }} onGesture={gesture} />
          ) : (
            <div className="flex items-start justify-between gap-2">
              <p tabIndex={-1} className="text-muted outline-none">
                {view.you === null ? 'You are watching this game.' : 'Nothing for you to do right now.'}
              </p>
              {undo}
            </div>
          )}
        </section>
        {view.you === null ? (
          <Watching room={room} />
        ) : (
          <OwnCards
            {...{ view, marks, disabled, onThing }}
            onRead={(card) => toggleDetail({ type: 'card', card })}
            isUseful={(thing) => decision?.options.some((o) => mentions(o, thing)) ?? false}
          />
        )}
      </div>
      <div className="flex min-h-0 flex-col gap-2 [grid-area:log]">
        <Supplies view={view} />
        <Inspector view={view} names={names} />
        {!isReading && !settingUp && <Recap log={log} you={view.you} seats={seats} names={names} />}
        <Log groups={groups} seats={view.seats} you={view.you} />
      </div>
      <CardMotions you={view.you} />
      <HeldThing view={view} />
    </div>
  );
}

function TopBar({ room }: { room: RoomState }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 [grid-area:top]">
      <h1 className="text-sm">
        Room <strong className="tracking-wider">{room.code}</strong>
      </h1>
      <div className="flex items-center gap-3">
        <ConnectionStatus />
        <button type="button" className="btn" popoverTarget="links">
          Options
        </button>
        <div
          id="links"
          popover="auto"
          className="panel fixed inset-auto top-14 right-3 w-80 max-w-[90vw] p-4 text-ink shadow-lg"
        >
          <div className="grid gap-4">
            <RoomLink code={room.code} />
            {room.you !== null && <PersonalLink code={room.code} />}
            {room.you !== null && <NotifySetting />}
          </div>
        </div>
      </div>
    </header>
  );
}

function Watching({ room }: { room: RoomState }) {
  return (
    <section className="panel p-3 text-sm text-muted">
      <p>Hands are hidden from you, and players can't tell what you are looking at.</p>
      {canRejoin(room) && (
        <button type="button" className="btn mt-2" onClick={stopWatching}>
          Rejoin as a player
        </button>
      )}
    </section>
  );
}
