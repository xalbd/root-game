import type { ClientMessage } from '@root/protocol';
import { send, useRoom } from './store.ts';

/** Sends these to a room that is about to open, one after another, as soon as this player has a seat there. */
export function sendThere(code: string, messages: ClientMessage[]) {
  const { code: here } = useRoom.getState();
  const left = [...messages];
  const stop = useRoom.subscribe(({ code: now, room, status, busy }) => {
    if (left.length === 0 || (now !== null && now !== here && now !== code)) return stop();
    if (now !== code || room?.code !== code || room.you === null || status !== 'live' || busy) return;
    const message = left.shift();
    if (message) send(message);
  });
}
