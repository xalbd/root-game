import { MAX_PLAYERS, MIN_PLAYERS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { type SubmitEvent, useState } from 'react';
import { joinRoom } from '../lib/api.ts';
import { notify, reconnect, send, useRoom, watch } from '../lib/store.ts';
import { saveToken } from '../lib/token.ts';
import { PersonalLink, RoomLink } from './Links.tsx';
import { canRejoin, RejoinChoices, RejoinWaiting } from './Rejoin.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';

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
      {joined && room.status === 'lobby' && !room.readOnly && <Start room={room} />}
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
  const full = room.players.length >= MAX_PLAYERS;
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
        Players ({room.players.length} of {MAX_PLAYERS})
      </h2>
      {room.players.length === 0 && <p className="text-sm text-muted">Nobody has joined yet.</p>}
      <ul className="divide-y divide-line">
        {room.players.map((p) => (
          <li key={p.id} className="flex items-center justify-between py-2">
            <span className="font-medium">
              {p.name}
              {p.id === room.you && ' (you)'}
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

function Start({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const missing = MIN_PLAYERS - room.players.length;
  return (
    <section className="grid gap-1.5">
      <button
        type="button"
        className="btn btn-main min-h-12! text-base"
        disabled={missing > 0 || busy || status !== 'live'}
        onClick={() => send({ type: 'start' })}
      >
        Start the game
      </button>
      <p className="text-center text-sm text-muted">
        {missing > 0
          ? `Waiting for at least ${MIN_PLAYERS} players.`
          : 'Nobody can join after the start. Turn order is random.'}
      </p>
    </section>
  );
}
