import type { ClientMessage, PublicLogEntry, RoomState, ServerMessage } from '@root/protocol';
import { create } from 'zustand';
import { roomExists } from './api.ts';
import { type Draft, emptyDraft, type Gesture, perform, toIntent } from './choose.ts';
import { type Connection, connect, type Status } from './connection.ts';
import { errorText } from './errors.ts';
import { spliceLog } from './log.ts';
import { forgetToken, loadToken, rejectToken } from './token.ts';

interface RoomStore {
  code: string | null;
  /** The server's word on everything. Never changed here, only replaced. */
  room: RoomState | null;
  log: PublicLogEntry[];
  status: Status;
  /** We sent something and the server hasn't answered yet. */
  busy: boolean;
  /** The room can't be shown at all. */
  missing: boolean;
  notice: string | null;
  /** This visitor said they only want to watch. */
  watching: boolean;
  draft: Draft;
}

const initial: RoomStore = {
  code: null,
  room: null,
  log: [],
  status: 'connecting',
  busy: false,
  missing: false,
  notice: null,
  watching: false,
  draft: emptyDraft,
};

export const useRoom = create<RoomStore>(() => initial);
const set = useRoom.setState;
let connection: Connection | null = null;
/** What the current socket said hello with. Another tab may have stored a newer token since. */
let usedToken: string | null = null;

export function enterRoom(code: string) {
  leaveRoom();
  set({ ...initial, code });
  const { protocol, host } = location;
  connection = connect({
    url: `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}/api/rooms/${code}/ws`,
    token: () => {
      usedToken = loadToken(code);
      return usedToken;
    },
    onMessage: (m) => receive(code, m),
    onStatus: (status) => set(status === 'live' ? { status } : { status, busy: false }),
    onRefused: async () => {
      if (!(await roomExists(code)) && useRoom.getState().code === code) giveUp();
    },
  });
}

export function leaveRoom() {
  connection?.stop();
  connection = null;
}

/** Say hello again, for example as the player we have just become. */
export const reconnect = () => connection?.restart();

export function receive(code: string, m: ServerMessage) {
  if (m.type === 'state') {
    const { log, room } = useRoom.getState();
    const next = spliceLog(log, m.log);
    if (!next) return reconnect();
    const newDecision = room?.view?.decisions[0]?.id !== m.view?.decisions[0]?.id;
    if (room?.you != null && m.you === null) {
      if (loadToken(code) !== usedToken) return reconnect(); // we have joined again in another tab
      forgetToken(code, usedToken);
      set({ notice: 'You are no longer in this game. You can join again.' });
    }
    set({ room: m, log: next, busy: false, ...(newDecision ? { draft: emptyDraft } : {}) });
    return;
  }
  set({ busy: false, notice: errorText(m) });
  if (m.error === 'bad-token') {
    rejectToken(code, usedToken);
    reconnect();
  }
  if (m.error === 'no-such-room') giveUp();
}

function giveUp() {
  set({ missing: true });
  leaveRoom();
}

export function send(message: ClientMessage) {
  if (useRoom.getState().busy) return;
  if (connection?.send(message)) set({ busy: true, notice: null });
}

/** Every way of choosing something, whether by button, board or keyboard, comes through here. */
export function gesture(g: Gesture) {
  const { room, draft, busy, status } = useRoom.getState();
  const decision = room?.view?.decisions[0];
  if (!room || !decision || room.readOnly || busy || status !== 'live') return;
  const result = perform(decision, draft, g);
  set({ draft: result.draft });
  if (result.chosen) send({ type: 'intent', intent: toIntent(decision, result.chosen) });
}

export const dismissNotice = () => set({ notice: null });
export const watch = () => set({ watching: true });
export const notify = (notice: string) => set({ notice });
