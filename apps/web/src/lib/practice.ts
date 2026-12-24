import { OFFERED_FACTIONS } from '@root/engine';
import { createRoom, joinRoom } from './api.ts';
import { navigate, roomPath } from './router.ts';
import { sendThere } from './sendThere.ts';
import { saveToken } from './token.ts';

/** The base game. */
const PLAYERS = 4;

/** Opens a room with three bots. The easiest faction comes first, and everything can still be changed. */
export async function practise() {
  const { code } = await createRoom();
  saveToken(code, (await joinRoom(code, { name: 'Player' })).token);
  const [own = null, ...others] = OFFERED_FACTIONS.slice(0, PLAYERS);
  sendThere(code, [
    { type: 'chooseFaction', faction: own },
    ...others.map((faction) => ({ type: 'addComputer' as const, faction })),
  ]);
  navigate(roomPath(code));
}
