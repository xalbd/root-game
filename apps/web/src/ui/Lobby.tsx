import { MAX_PLAYERS, MIN_PLAYERS, OFFERED_FACTIONS, reachCheck, reachOf } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { type SubmitEvent, useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { joinRoom } from '../lib/api.ts';
import { join as list } from '../lib/names.ts';
import { notify, reconnect, send, useRoom, watch } from '../lib/store.ts';
import { saveToken } from '../lib/token.ts';
import { LawRef } from './LawRef.tsx';
import { PersonalLink, RoomLink } from './Links.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { canRejoin, RejoinChoices, RejoinWaiting } from './Rejoin.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';

/** Everybody plays a different faction, so there are no more seats than factions to choose from. */
const SEATS = Math.min(MAX_PLAYERS, OFFERED_FACTIONS.length);

export function Lobby({ room }: { room: RoomState }) {
  const joined = room.you !== null;
  const watching = useRoom((s) => s.watching);
  return (
    <main className="mx-auto grid max-w-xl gap-4 p-4 sm:pt-12">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold">
          Room <span className="tracking-widest">{room.code}</span>
        </h1>
        <ConnectionStatus />
      </header>
      <Notice />
      {room.rejoin.mine && <RejoinWaiting room={room} request={room.rejoin.mine} />}
      {!joined && (room.view || !room.readOnly) && <Welcome room={room} watching={watching} />}
      <Players room={room} />
      {room.status === 'lobby' && !room.readOnly && (
        <>
          <Factions room={room} />
          {joined && <Start room={room} />}
        </>
      )}
      {room.status !== 'lobby' && !room.view && (
        <p className="panel p-4 font-medium">The board can't be shown either.</p>
      )}
      <section className="panel grid gap-4 p-4">
        <RoomLink code={room.code} />
        {joined && <PersonalLink code={room.code} />}
      </section>
    </main>
  );
}

function Welcome({ room, watching }: { room: RoomState; watching: boolean }) {
  if (room.status !== 'lobby') {
    return (
      <section className="panel grid gap-3 p-4">
        <h2 className="text-lg font-semibold">
          {room.status === 'finished' ? 'This game is over' : 'This game has already started'}
        </h2>
        {canRejoin(room) && <RejoinChoices room={room} />}
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {room.rejoin.mine ? 'You can watch in the meantime.' : 'Not one of the players?'}
          <button type="button" className="btn" onClick={watch}>
            Just watch
          </button>
        </p>
      </section>
    );
  }
  const full = room.players.length >= SEATS;
  return (
    <section className="panel grid gap-3 p-4">
      <h2 className="text-lg font-semibold">
        {watching ? 'You are watching' : full ? 'All seats are taken' : 'Join this game'}
      </h2>
      {watching && <p className="text-sm text-muted">The game will appear here when it starts.</p>}
      {!full && <JoinForm code={room.code} />}
      {!watching && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          Don't want to play?
          <button type="button" className="btn" onClick={watch}>
            Just watch
          </button>
        </p>
      )}
    </section>
  );
}

function JoinForm({ code }: { code: string }) {
  const [name, setName] = useState('');
  const [joining, setJoining] = useState(false);

  async function join(e: SubmitEvent) {
    e.preventDefault();
    setJoining(true);
    try {
      const { token } = await joinRoom(code, { name: name.trim() });
      saveToken(code, token);
      reconnect();
    } catch (error) {
      notify((error as Error).message);
      setJoining(false);
    }
  }
  return (
    <form onSubmit={join} className="grid gap-1.5">
      <label htmlFor="name" className="text-sm font-medium">
        Your name, shown to everyone
      </label>
      <div className="flex gap-2">
        <input
          id="name"
          className="field"
          maxLength={20}
          autoComplete="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-main min-h-11!" disabled={joining || !name.trim()}>
          {joining ? 'Joining…' : 'Join'}
        </button>
      </div>
    </form>
  );
}

function Players({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const canRemove = (p: RoomState['players'][number]) =>
    room.you !== null && room.status === 'lobby' && !room.readOnly && (p.id === room.you || !p.connected);
  return (
    <section className="panel grid gap-2 p-4">
      <h2 className="text-lg font-semibold">
        Players ({room.players.length} of {SEATS})
      </h2>
      {room.players.length === 0 && <p className="text-sm text-muted">Nobody has joined yet.</p>}
      <ul className="divide-y divide-line">
        {room.players.map((p) => (
          <li key={p.id} className="flex items-center justify-between py-2">
            <span className="flex items-center gap-2">
              {p.faction ? (
                <PlayerMark faction={p.faction} />
              ) : (
                <span aria-hidden="true" className="size-8 rounded-full border-2 border-dashed border-edge" />
              )}
              <span className="leading-tight">
                <strong className="font-medium">
                  {p.name}
                  {p.id === room.you && ' (you)'}
                </strong>
                <br />
                <span className="text-sm text-muted">
                  {p.faction ? factionUi(p.faction).name : 'No faction yet'}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-3 text-sm text-muted">
              {p.connected ? 'Here' : 'Away'}
              {canRemove(p) && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy || status !== 'live'}
                  aria-label={p.id === room.you ? 'Leave this game' : `Remove ${p.name}`}
                  onClick={() => send({ type: 'removePlayer', playerId: p.id })}
                >
                  {p.id === room.you ? 'Leave' : 'Remove'}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Everyone can read about the factions. Players choose one, and can change their mind until the start. */
function Factions({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const me = room.players.find((p) => p.id === room.you);
  const choose = (faction: string | null) => send({ type: 'chooseFaction', faction });
  return (
    <section aria-labelledby="factions" className="panel grid gap-3 p-4">
      <h2 id="factions" className="text-lg font-semibold">
        {me && !me.faction ? 'Choose your faction' : 'Factions'}
      </h2>
      <ul className="grid gap-3">
        {OFFERED_FACTIONS.map((id) => {
          const { name, intro } = factionUi(id);
          const owner = room.players.find((p) => p.faction === id);
          const isMine = owner !== undefined && owner.id === room.you;
          return (
            <li
              key={id}
              className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-lg border-2 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] ${
                isMine ? 'border-ink' : 'border-line'
              }`}
            >
              <PlayerMark faction={id} className="size-12" />
              <div>
                <h3 className="font-semibold">{name}</h3>
                <p className="text-sm">{intro?.style}</p>
                <p className="mt-1 text-sm text-muted">{intro?.difficulty}</p>
              </div>
              <div className="col-start-2 sm:col-start-3">
                {me && (!owner || isMine) ? (
                  <button
                    type="button"
                    className={`btn ${isMine ? '' : 'btn-main'}`}
                    aria-label={isMine ? `Give up ${name}` : `Play ${name}`}
                    disabled={busy || status !== 'live'}
                    onClick={() => choose(isMine ? null : id)}
                  >
                    {isMine ? 'Give up' : 'Play this'}
                  </button>
                ) : (
                  owner && <p className="text-sm font-medium">{owner.name} plays this</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Start({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const undecided = room.players.filter((p) => !p.faction);
  const chosen = room.players.flatMap((p) => p.faction ?? []);
  const isReady = room.players.length >= MIN_PLAYERS && undecided.length === 0;
  const text =
    room.players.length < MIN_PLAYERS
      ? `Waiting for at least ${MIN_PLAYERS} players.`
      : undecided.length > 0
        ? `Waiting for ${list(undecided.map((p) => p.name))} to choose a faction.`
        : 'Nobody can join after the start. Turn order is random.';
  return (
    <section className="grid gap-1.5">
      {isReady && <ReachWarning factions={chosen} />}
      <button
        type="button"
        className="btn btn-main min-h-12! text-base"
        disabled={!isReady || busy || status !== 'live'}
        onClick={() => send({ type: 'start' })}
      >
        Start the game
      </button>
      <p className="text-center text-sm text-muted">{text}</p>
    </section>
  );
}

/** Law 5.2 advises against some mixes of factions, but leaves it to the players. */
function ReachWarning({ factions }: { factions: string[] }) {
  const { total, needed, enough } = reachCheck(factions);
  if (enough) return null;
  return (
    <p role="status" className="rounded-lg border-2 border-ink bg-panel px-4 py-2 text-sm">
      <strong className="font-semibold">These factions may not meet often enough for a lively game.</strong>{' '}
      Their reach adds up to {total} (
      {factions.map((id) => `${factionUi(id).name} ${reachOf(id)}`).join(', ')}), and the rules advise at
      least {needed} for {factions.length} players. You can still start. <LawRef rule="5.2" />
    </p>
  );
}
