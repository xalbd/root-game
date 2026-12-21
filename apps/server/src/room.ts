import {
  answerUndo,
  applyIntent,
  type LogEntry,
  MAX_PLAYERS,
  MIN_PLAYERS,
  openRequest,
  redactEvent,
  requestUndo,
  type Seat,
  type Session,
  type SessionResult,
  setUp,
  startSession,
  TOY_FACTIONS,
  undoStatus,
  viewFor,
} from '@root/engine';
import type { ClientMessage, ErrorCode, ErrorReply, PublicLogEntry, RoomState } from '@root/protocol';
import { randomSeed, shuffle } from './random.ts';

/*
 * What a room does, with nothing about where it is stored or how messages travel, so that it can run on any
 * host. Rooms are never changed in place: an action returns a new one, which the host saves and then shows.
 */

export interface Player {
  id: number;
  name: string;
  tokenHash: string;
  seat: Seat | null;
}

export interface Room {
  code: string;
  players: Player[];
  session: Session | null;
  /** Saved under other rules than the ones running now: it can be looked at, but not played. */
  readOnly: boolean;
}

export type Outcome = { ok: true; room: Room } | { ok: false; error: ErrorReply };
export type Action = Exclude<ClientMessage, { type: 'hello' }>;

const refuse = (error: ErrorCode, detail?: string): Outcome => ({
  ok: false,
  error: detail === undefined ? { error } : { error, detail },
});
const OLD_RULES = 'This game was saved by a different version of the rules, so it can only be viewed.';

export const newRoom = (code: string): Room => ({ code, players: [], session: null, readOnly: false });

export function join(room: Room, name: string, tokenHash: string): Outcome {
  if (room.session) return refuse('already-started');
  if (room.readOnly) return refuse('refused', OLD_RULES);
  if (room.players.length >= MAX_PLAYERS) return refuse('room-full');
  const player: Player = { id: room.players.length + 1, name, tokenHash, seat: null };
  return { ok: true, room: { ...room, players: [...room.players, player] } };
}

export function act(room: Room, playerId: number | null, action: Action, now: number): Outcome {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return refuse('not-a-player');
  if (room.readOnly) return refuse('refused', OLD_RULES);
  if (action.type === 'start') return start(room);
  const { session } = room;
  const { seat } = player;
  if (!session || seat === null) return refuse('not-started');

  const change = (): SessionResult => {
    switch (action.type) {
      case 'intent':
        return applyIntent(session, seat, action.intent);
      case 'undo':
        return requestUndo(session, seat, now, randomSeed());
      case 'answerUndo':
        return answerUndo(session, seat, action.requestId, action.approve, now, randomSeed());
    }
  };
  const result = change();
  return result.ok
    ? { ok: true, room: { ...room, session: result.session } }
    : refuse('refused', result.error);
}

function start(room: Room): Outcome {
  if (room.session) return refuse('already-started');
  if (room.players.length < MIN_PLAYERS) return refuse('not-enough-players');
  const order = shuffle(room.players.map((p) => p.id)); // Law 5.1.1
  const session = startSession(setUp(TOY_FACTIONS.slice(0, order.length), randomSeed()));
  return {
    ok: true,
    room: { ...room, session, players: room.players.map((p) => ({ ...p, seat: order.indexOf(p.id) })) },
  };
}

/** Everything one viewer may see. Player fields are listed one by one, so that token hashes stay here. */
export function roomState(
  room: Room,
  viewer: number | null,
  logFrom: number,
  connected: ReadonlySet<number>,
  now: number,
): RoomState {
  const { session } = room;
  const seat = room.players.find((p) => p.id === viewer)?.seat ?? null;
  // The current rules may not be able to read an old game. Show what they can.
  const attempt = <T>(f: () => T, otherwise: T): T => {
    if (!room.readOnly) return f();
    try {
      return f();
    } catch {
      return otherwise;
    }
  };
  const view = session && attempt(() => viewFor(session.state, seat), null);
  const request = session && openRequest(session, now);
  return {
    type: 'state',
    code: room.code,
    status: !session ? 'lobby' : view?.winners.length ? 'finished' : 'playing',
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      connected: connected.has(p.id),
    })),
    you: viewer,
    version: session?.version ?? 0,
    view,
    log: {
      from: logFrom,
      entries: session
        ? attempt(() => session.log.slice(logFrom).map((entry) => redactEntry(entry, seat)), [])
        : [],
    },
    undo: {
      mode: session && seat !== null && !room.readOnly ? undoStatus(session, seat).mode : 'none',
      request: request && { id: request.id, by: request.by, approvals: request.approvals },
    },
  };
}

function redactEntry(entry: LogEntry, viewer: Seat | null): PublicLogEntry {
  if (entry.type === 'undo') return entry;
  return { ...entry, events: entry.events.map((e) => redactEvent(e, viewer)) };
}
