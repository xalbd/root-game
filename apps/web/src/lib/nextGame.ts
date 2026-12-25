import { SECONDS, STANDARD } from '@root/engine';
import type { NextRoom } from '@root/protocol';
import { createRoom, joinRoom } from './api.ts';
import { navigate, roomPath } from './router.ts';
import { sendThere } from './sendThere.ts';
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
    const next = await nextRoom(code);
    if (!next) return;
    // Whoever opened the room brings the map, the deck, landmarks and the bots, or they would come once for every player.
    if (next.code === created.code) bringTable(next.code);
    await goToNext();
  } catch (error) {
    notify((error as Error).message);
  }
}

const isSecond = (id: string | null) => id !== null && SECONDS.includes(id);
/** The same expansions, map, deck, landmarks, setup and bots there. */
function bringTable(code: string) {
  const { room } = useRoom.getState();
  if (!room) return;
  sendThere(code, [
    // First of all, because the others may come from them.
    ...(room.boxes?.length === 0 ? [] : [{ type: 'chooseBoxes' as const, boxes: room.boxes }]),
    ...(room.map === STANDARD.map ? [] : [{ type: 'chooseMap' as const, map: room.map }]),
    ...(room.deckId === STANDARD.deck ? [] : [{ type: 'chooseDeck' as const, deck: room.deckId }]),
    ...(room.landmarks ? [{ type: 'chooseLandmarks' as const, ...room.landmarks }] : []),
    ...(room.hirelings ? [{ type: 'chooseHirelings' as const, from: room.hirelings }] : []),
    ...(room.advanced ? [{ type: 'chooseSetup' as const, advanced: room.advanced }] : []),
    ...Object.entries(room.clockwork ?? {}).map(([faction, choice]) => ({
      type: 'chooseClockwork' as const,
      faction,
      ...choice,
    })),
    // In a draft, bots choose a faction again as well.
    ...room.players
      .filter((p) => p.computer)
      // Whoever is the second of a kind comes after the first (Law 9.7).
      .toSorted((a, b) => Number(isSecond(a.faction)) - Number(isSecond(b.faction)))
      .map((p) => ({ type: 'addComputer' as const, faction: room.advanced?.from ? null : p.faction })),
  ]);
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
