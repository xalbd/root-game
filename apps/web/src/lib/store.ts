import type { Decision } from '@root/engine';
import type { ClientMessage, Past, PublicLogEntry, RoomState, ServerMessage } from '@root/protocol';
import { create } from 'zustand';
import { roomExists } from './api.ts';
import { type Draft, emptyDraft, type Gesture, perform, toIntent } from './choose.ts';
import { type Connection, connect, type Status } from './connection.ts';
import { lostWithBoxes } from './edition.ts';
import { errorText, REJOIN_GONE, rejoinEndText } from './errors.ts';
import { spliceLog } from './log.ts';
import { playerName } from './names.ts';
import { watchForNewVersion } from './newVersion.ts';
import { withNamedLabels } from './prompt.ts';
import {
  forgetPending,
  forgetToken,
  loadPending,
  loadToken,
  promotePending,
  rejectToken,
  savePending,
} from './token.ts';
import { warningFor } from './warning.ts';
import { isWatching, rememberWatching } from './watching.ts';

interface RoomStore {
  code: string | null;
  /** The server's word on everything. Never changed here, only replaced. */
  room: RoomState | null;
  log: PublicLogEntry[];
  status: Status;
  /** How long the server last took to answer, in milliseconds, or null while that isn't known. */
  ping: number | null;
  /** We sent something and the server hasn't answered yet. */
  busy: boolean;
  /** The room can't be shown at all. */
  missing: boolean;
  notice: string | null;
  /** This visitor said they only want to watch. */
  watching: boolean;
  draft: Draft;
  /** The earlier position they want to see, or null for now. See lib/replay.ts. */
  lookingAt: number | null;
  /** The one on screen, which follows a moment later. */
  past: Past | null;
  askedFor: number | null;
  asking: boolean;
  playing: boolean;
}

const initial: RoomStore = {
  code: null,
  room: null,
  log: [],
  status: 'connecting',
  ping: null,
  busy: false,
  missing: false,
  notice: null,
  watching: false,
  draft: emptyDraft,
  lookingAt: null,
  past: null,
  askedFor: null,
  asking: false,
  playing: false,
};

export const useRoom = create<RoomStore>(() => initial);
const set = useRoom.setState;
let connection: Connection | null = null;
let versions: ReturnType<typeof watchForNewVersion> | null = null;
/** What the current socket said hello with. Another tab may have stored a newer token since. */
let usedToken: string | null = null;
/** The current socket's token for a request to rejoin, until somebody agrees. Never set together with `usedToken`. */
let usedPending: string | null = null;

export function enterRoom(code: string) {
  leaveRoom();
  set({ code, watching: isWatching(code) });
  const { protocol, host } = location;
  let wasLost = false;
  // Not in the middle of a choice, or of looking back.
  versions = watchForNewVersion(() => {
    const { draft, lookingAt } = useRoom.getState();
    return draft.steps.length === 0 && draft.look === null && lookingAt === null;
  });
  connection = connect({
    url: `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}/api/rooms/${code}/ws`,
    token: () => {
      usedToken = loadToken(code);
      usedPending = usedToken ? null : loadPending(code);
      return usedToken ?? usedPending;
    },
    onMessage: (m) => receive(code, m),
    onStatus: (status) => {
      set(
        status === 'live' ? { status } : { status, ping: null, busy: false, asking: false, askedFor: null },
      );
      if (status === 'live' && wasLost) versions?.onReconnect();
      wasLost = status === 'waiting' || (wasLost && status === 'connecting');
    },
    onPing: (ping) => set({ ping }),
    onRefused: async () => {
      if (!(await roomExists(code)) && useRoom.getState().code === code) giveUp();
    },
  });
}

function disconnect() {
  versions?.stop();
  versions = null;
  connection?.stop();
  connection = null;
}

/** Leaves nothing behind that the next room could show for a moment. */
export function leaveRoom() {
  disconnect();
  set(initial);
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
    const lost = room && lostWithBoxes(room, m);
    if (lost) set({ notice: lost });
    if (m.you !== null && usedPending) {
      promotePending(code, usedPending);
      [usedToken, usedPending] = [usedPending, null];
    }
    set({ room: withNamedLabels(m), log: next, busy: false, ...(newDecision ? { draft: emptyDraft } : {}) });
    return;
  }
  if (m.type === 'past') {
    set(({ lookingAt }) => ({ asking: false, past: lookingAt === null ? null : m }));
    return;
  }
  if (m.type === 'rejoinAsked') {
    savePending(code, m.token);
    usedPending = m.token;
    return;
  }
  if (m.type === 'rejoinEnded') {
    forgetPending(code, usedPending);
    usedPending = null;
    const { room } = useRoom.getState();
    if (room) set({ notice: rejoinEndText(playerName(room, m.playerId), m.why) });
    return;
  }
  if (m.error === 'bad-token' && usedPending) {
    forgetPending(code, usedPending);
    set({ busy: false, notice: REJOIN_GONE });
    return reconnect();
  }
  const { asking } = useRoom.getState();
  set({
    busy: false,
    notice: errorText(m),
    ...(asking ? { asking: false, lookingAt: null, past: null } : {}),
  });
  if (m.error === 'bad-token') {
    rejectToken(code, usedToken);
    reconnect();
  }
  if (m.error === 'no-such-room') giveUp();
}

function giveUp() {
  set({ missing: true });
  disconnect();
}

export function send(message: ClientMessage) {
  if (useRoom.getState().busy) return;
  if (connection?.send(message)) set({ busy: true, notice: null });
}

/** For something that changes nothing, so the player needn't wait for the answer. */
export const ask = (message: ClientMessage): boolean => connection?.send(message) ?? false;

/** The question that the player can answer right now. */
export function openDecision({ room, busy, status, lookingAt } = useRoom.getState()): Decision | null {
  if (!room || room.readOnly || busy || status !== 'live' || lookingAt !== null) return null;
  return room.view?.decisions[0] ?? null;
}

/** Every way of choosing something, whether by button, board, dragging or keyboard, comes through here. */
export function gesture(g: Gesture) {
  const { room, draft } = useRoom.getState();
  const decision = openDecision();
  if (!decision) return;
  const seat = room?.view?.seats.find((s) => s.seat === decision.seat);
  const result = perform(decision, draft, g, warningFor(seat));
  set({ draft: result.draft });
  if (result.chosen) send({ type: 'intent', intent: toIntent(decision, result.chosen) });
}

export const dismissNotice = () => set({ notice: null });
export const watch = () => setWatching(true);
export const stopWatching = () => setWatching(false);
function setWatching(watching: boolean) {
  set({ watching });
  rememberWatching(useRoom.getState().code, watching);
}

export function askToRejoin(playerId: number) {
  const { code } = useRoom.getState();
  // Another tab of this browser is already a player, or has already asked. Show that instead.
  if (code && (loadToken(code) || loadPending(code))) return reconnect();
  send({ type: 'askToRejoin', playerId });
}
export const notify = (notice: string) => set({ notice });
