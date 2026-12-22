import type { RejoinRequest, RoomState } from '@root/protocol';
import { count, playerName } from '../lib/names.ts';
import { askToRejoin, send, useRoom } from '../lib/store.ts';
import { PlayerMark } from './PlayerMark.tsx';

export const canRejoin = (room: RoomState) =>
  room.you === null && !room.rejoin.mine && room.status === 'playing' && !room.readOnly;

/** For someone who has lost their token: which of the players who are away are they? */
export function RejoinChoices({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const away = room.players.filter((p) => !p.connected);
  if (away.length === 0) {
    return (
      <p className="text-sm text-muted">
        Every player is connected, so there is nobody to rejoin as. If you are one of them, open your personal
        link on this device. You can copy it under Options wherever you are still connected.
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      <h3 id="rejoin-as" className="font-semibold">
        Rejoin as
      </h3>
      <ul aria-labelledby="rejoin-as" className="flex flex-wrap gap-2">
        {away.map((p) => {
          const faction = room.view?.seats.find((s) => s.seat === p.seat)?.faction;
          const name = playerName(room, p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                className="btn min-h-11!"
                aria-label={`Rejoin as ${name}`}
                disabled={busy || status !== 'live'}
                onClick={() => askToRejoin(p.id)}
              >
                {faction && <PlayerMark faction={faction} className="size-6" />}
                {name}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">
        Another player has to confirm that it's you. If you have your personal link, open it instead: it works
        at once.
      </p>
    </div>
  );
}

/** What the person who asked sees until somebody answers. */
export function RejoinWaiting({ room, request }: { room: RoomState; request: RejoinRequest }) {
  const { status, busy } = useRoom();
  return (
    <section
      aria-label="Your request to rejoin"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border-2 border-ink bg-panel px-4 py-2"
    >
      <div role="status" className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">Waiting for another player to confirm</p>
        <p className="text-sm text-muted">
          You asked to rejoin as {playerName(room, request.playerId)}. If they want to check, your request is
          number {request.id}. It stays open for 24 hours, even if you close this page.
        </p>
      </div>
      <button
        type="button"
        className="btn"
        disabled={busy || status !== 'live'}
        onClick={() => send({ type: 'cancelRejoin' })}
      >
        Cancel request
      </button>
    </section>
  );
}

/** Asks one thing at a time, so that several requests can't cover the board. */
export function RejoinPrompt({ room, disabled }: { room: RoomState; disabled: boolean }) {
  const [request, ...more] = room.rejoin.toAnswer;
  if (!request) return null;
  const name = playerName(room, request.playerId);
  const answer = (approve: boolean) => send({ type: 'answerRejoin', requestId: request.id, approve });
  return (
    <section
      aria-label="Request to rejoin"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border-2 border-ink bg-panel px-4 py-2"
    >
      <div role="status" className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">Someone wants to rejoin as {name}.</p>
        <p className="text-sm">
          Only agree if you know it's {name}: they will see {name}'s hand.
          {more.length > 0 &&
            ` This is request ${request.id}, and ${count(more.length, 'more is', 'more are')} waiting. Ask ${name} for the number of theirs.`}
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-main" disabled={disabled} onClick={() => answer(true)}>
          Yes, that's {name}
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => answer(false)}>
          No
        </button>
      </div>
    </section>
  );
}
