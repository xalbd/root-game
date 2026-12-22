import type { NextRoom } from '@root/protocol';
import { createRoom, joinRoom } from './api.ts';
import { navigate, roomPath } from './router.ts';
import { notify, send, useRoom } from './store.ts';
import { loadToken, saveToken } from './token.ts';

/* Another game with the same people, who are all still looking at the end of the last one. */

/**
 * The room that everybody here goes to next, as soon as there is one. Null if this room was left or the
 * connection was lost before that.
 */
function nextRoom(code: string): Promise<NextRoom | null> {
  return new Promise((resolve) => {
    const look = () => {
      const { code: now, room, status } = useRoom.getState();
      const isWaiting = now === code && status === 'live';
      if (isWaiting && !room?.next) return false;
      resolve(isWaiting ? (room?.next ?? null) : null);
      return true;
    };
    if (look()) return;
    const stop = useRoom.subscribe(() => {
      if (look()) stop();
    });
  });
}

/** Opens a room, tells everybody here, and goes there. If somebody else was faster, it goes to theirs. */
export async function playAgain() {
  const { code } = useRoom.getState();
  if (!code) return;
  try {
    const created = await createRoom();
    if (useRoom.getState().code !== code) return;
    send({ type: 'nextRoom', code: created.code });
    if (await nextRoom(code)) await goToNext();
  } catch (error) {
    notify((error as Error).message);
  }
}

/** Players take a seat there under the same name. Whoever watched can choose there. */
export async function goToNext() {
  const { room } = useRoom.getState();
  if (!room?.next) return;
  const { code } = room.next;
  const name = room.players.find((p) => p.id === room.you)?.name;
  try {
    if (name && !loadToken(code)) saveToken(code, (await joinRoom(code, { name })).token);
  } catch {
    // The room says why, for example that all seats are taken.
  }
  navigate(roomPath(code));
}
