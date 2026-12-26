import { useEffect } from 'react';
import { listenForFirstClick } from '../lib/speaker.ts';
import { enterRoom, leaveRoom, reconnect, useRoom } from '../lib/store.ts';
import { captureToken } from '../lib/token.ts';
import { Lobby } from './Lobby.tsx';
import { Missing } from './Missing.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';
import { Table } from './Table.tsx';

export function Room({ code }: { code: string }) {
  const { room, missing, watching } = useRoom();

  useEffect(() => {
    document.title = `Room ${code} · Root`;
    captureToken(code);
    enterRoom(code);
    // Pasting a personal link while the room is already open changes only the fragment.
    const onHash = () => {
      if (captureToken(code)) reconnect();
    };
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('hashchange', onHash);
      leaveRoom();
    };
  }, [code]);

  // Already in the lobby, so that the first turn can be heard.
  useEffect(listenForFirstClick, []);

  if (missing) {
    return (
      <Missing
        title="No such room"
        text={`There is no room ${code}. Check the link, or create a new room.`}
      />
    );
  }
  if (!room) {
    return (
      <main className="before-game grid min-h-dvh place-content-center gap-3 p-4">
        <div className="note grid justify-items-center gap-2 px-8 py-5 shadow-lg">
          <h1 className="text-xl font-semibold">Opening room {code}</h1>
          <ConnectionStatus />
        </div>
        <Notice />
      </main>
    );
  }
  if (room.view && (room.you !== null || watching)) return <Table room={room} view={room.view} />;
  return <Lobby room={room} />;
}
