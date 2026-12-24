import { DurableObject } from 'cloudflare:workers';
import {
  CLOSE_REPLACED,
  clientMessage,
  type ErrorReply,
  type JoinReply,
  type ServerMessage,
} from '@root/protocol';
import { newToken, sha256 } from './random.ts';
import {
  act,
  askToRejoin,
  type Change,
  cancelRejoin,
  computerToMove,
  declineInTime,
  endPointlessRejoins,
  join,
  moveComputer,
  newRoom,
  pastState,
  type Room,
  roomState,
  type Viewer,
} from './room.ts';
import { lastChanged, loadRoom, positionAt, saveRoom } from './store.ts';

const KEEP_ROOM_MS = 90 * 24 * 60 * 60 * 1000;
/** Between two decisions of computer players, so that people can follow what they do. */
const COMPUTER_PACE_MS = 1500;
const MAX_SOCKETS = 40;
const MAX_SOCKETS_PER_PLAYER = 5;
const MAX_MESSAGE_LENGTH = 4096;
const FLOOD = { messages: 50, perMs: 5000 };

interface Audience extends Viewer {
  /** How many log entries it has been sent. */
  logSent: number;
}
/** Kept with a socket while this object sleeps. */
interface Attachment {
  /** Rises with each socket, so the lowest is the oldest. */
  order: number;
  /** Null until it says hello. */
  viewer: Audience | null;
}
const attached = (ws: WebSocket) => ws.deserializeAttachment() as Attachment;
const viewerOf = (ws: WebSocket) => attached(ws).viewer;
const setViewer = (ws: WebSocket, viewer: Audience) =>
  ws.serializeAttachment({ ...attached(ws), viewer } satisfies Attachment);

/** Adapts one room to Cloudflare: storage, sockets and clean-up. The rules of a room are in room.ts. */
export class GameRoom extends DurableObject<Env> {
  #room: Room | null;
  #traffic = new WeakMap<WebSocket, { since: number; messages: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#room = loadRoom(ctx.storage.sql);
    // Answered without waking this object, so a client can check its connection for free.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** False if the code is taken. */
  async create(code: string): Promise<boolean> {
    if (this.#room) return false;
    const now = Date.now();
    const room = newRoom(code);
    saveRoom(this.ctx.storage, null, room, now);
    this.#room = room;
    await this.ctx.storage.setAlarm(now + KEEP_ROOM_MS);
    return true;
  }

  async join(name: string): Promise<JoinReply | ErrorReply> {
    if (!this.#room) return { error: 'no-such-room' };
    const token = newToken();
    const tokenHash = await sha256(token);
    // Others may have joined during the await, so nothing read before it may be used after it.
    const outcome = join(this.#room, name, tokenHash);
    if (!outcome.ok) return outcome.error;
    this.#commit(outcome);
    return { playerId: outcome.playerId, token };
  }

  override fetch(request: Request): Response {
    const refuse = (status: number, body: ErrorReply) => Response.json(body, { status });
    if (!this.#room) return refuse(404, { error: 'no-such-room' });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return refuse(426, { error: 'bad-message', detail: 'This address is for WebSockets.' });
    }
    if (!this.#makeRoom()) {
      return refuse(503, { error: 'refused', detail: 'Too many people are connected to this room.' });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    const newest = this.#sockets().at(-1);
    server.serializeAttachment({
      order: newest ? attached(newest).order + 1 : 0,
      viewer: null,
    } satisfies Attachment);
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    try {
      if (this.#isFlooding(ws)) return ws.close(1008, 'Too many messages');
      await this.#receive(ws, data);
    } catch (error) {
      console.error('Could not handle a message', error);
      send(ws, { type: 'error', error: 'refused', detail: 'Something went wrong on the server.' });
    }
  }

  override webSocketClose(ws: WebSocket) {
    // Without an answer the browser waits for one, 20 seconds in Firefox, and then reports a broken connection.
    ws.close();
    this.#disconnected(ws);
  }

  override webSocketError(ws: WebSocket) {
    this.#disconnected(ws);
  }

  /**
   * Set when the room is created. If it was used since, wait again, so that moves needn't touch it. Requests to
   * rejoin bring it forward, so that whoever is waiting hears when time is up. So does an ambush that a player said no
   * to in advance.
   */
  override async alarm() {
    if (!this.#room) return;
    this.#tidyRejoins();
    const declined = declineInTime(this.#room, Date.now());
    if (declined) this.#commit(declined);
    if (this.#connected().size > 0) this.#moveComputer();
    const expires = lastChanged(this.ctx.storage.sql) + KEEP_ROOM_MS;
    if (expires > Date.now()) {
      const { rejoins, declineAt } = this.#room;
      const next = Math.min(
        expires,
        ...rejoins.map((r) => r.expiresAt),
        declineAt?.time ?? expires,
        this.#computerMovesAt() ?? expires,
      );
      return this.ctx.storage.setAlarm(next);
    }
    // First, because an alarm that fails runs again, and must then still find the room.
    await this.ctx.storage.deleteAll();
    this.#room = null;
    for (const ws of this.#sockets()) ws.close(1001, 'This room has expired');
  }

  async #receive(ws: WebSocket, data: string | ArrayBuffer) {
    const fail = (error: ErrorReply) => send(ws, { type: 'error', ...error });
    const message = parse(data);
    if (!message) return fail({ error: 'bad-message' });
    if (!this.#room) return fail({ error: 'no-such-room' });

    if (message.type === 'hello') {
      const { token } = message;
      const viewer: Viewer = { playerId: null, rejoinId: null };
      if (token !== undefined) {
        // Holds back the messages behind this one, which rely on knowing who is speaking.
        const hash = await this.ctx.blockConcurrencyWhile(() => sha256(token));
        const player = this.#room.players.find((p) => p.tokenHash === hash);
        const request = this.#room.rejoins.find((r) => r.tokenHash === hash);
        if (player) viewer.playerId = player.id;
        else if (request) viewer.rejoinId = request.id;
        else return fail({ error: 'bad-token' });
      }
      const before = this.#connected();
      setViewer(ws, { ...viewer, logSent: 0 });
      if (viewer.playerId !== null) this.#closeExtras(ws, viewer.playerId);
      if (this.#tidyRejoins()) return this.#wakeForComputer();
      const after = this.#connected();
      if (after.symmetricDifference(before).size > 0) this.#broadcast();
      else this.#show(ws, after);
      return this.#wakeForComputer();
    }

    const viewer = viewerOf(ws);
    if (!viewer) return fail({ error: 'bad-message', detail: 'Say hello first.' });
    if (message.type === 'askToRejoin') return this.#askToRejoin(ws, message.playerId);
    if (message.type === 'lookBack') return this.#lookBack(ws, viewer, message.version);
    const outcome =
      message.type === 'cancelRejoin'
        ? cancelRejoin(this.#room, viewer)
        : act(this.#room, viewer.playerId, message, this.#connected(), Date.now());
    if (outcome.ok) this.#commit(outcome);
    this.#tidyRejoins();
    if (!outcome.ok) return this.#refuse(ws, outcome.error);
    if (this.#room.declineAt) await this.#wakeAt(this.#room.declineAt.time);
    await this.#wakeForComputer();
  }

  /** Null while nobody is there to watch, so that people come back to the table as they left it. */
  #computerMovesAt(): number | null {
    const now = Date.now();
    const isDue = this.#room && this.#connected().size > 0 && computerToMove(this.#room, now);
    return isDue ? now + COMPUTER_PACE_MS : null;
  }

  async #wakeForComputer() {
    const time = this.#computerMovesAt();
    if (time !== null) await this.#wakeAt(time);
  }

  #moveComputer() {
    if (!this.#room) return;
    try {
      const moved = moveComputer(this.#room, Date.now());
      if (moved) this.#commit(moved);
    } catch (error) {
      console.error('A computer player is stuck', error);
    }
  }

  #lookBack(ws: WebSocket, viewer: Viewer, version: number) {
    const { session } = this.#room ?? {};
    if (!this.#room || !session) return this.#refuse(ws, { error: 'not-started' });
    const position = positionAt(this.ctx.storage.sql, version) ?? session;
    const past = pastState(this.#room, viewer, position.version, position.state);
    if (past) send(ws, past);
    else this.#refuse(ws, { error: 'refused', detail: 'too-old' });
  }

  async #askToRejoin(ws: WebSocket, playerId: number) {
    const token = newToken();
    const tokenHash = await this.ctx.blockConcurrencyWhile(() => sha256(token));
    const viewer = viewerOf(ws);
    if (!this.#room || !viewer) return;
    const now = Date.now();
    const outcome = askToRejoin(this.#room, viewer, playerId, tokenHash, this.#connected(), now);
    if (!outcome.ok) return this.#refuse(ws, outcome.error);
    this.#save(outcome.room);
    const request = outcome.room.rejoins.at(-1);
    if (!request) return;
    setViewer(ws, { ...viewer, rejoinId: request.id });
    send(ws, { type: 'rejoinAsked', token });
    this.#broadcast();
    await this.#wakeAt(request.expiresAt);
  }

  /** Unless it wakes up earlier anyway. */
  async #wakeAt(time: number) {
    const alarm = await this.ctx.storage.getAlarm();
    if (alarm === null || alarm > time) await this.ctx.storage.setAlarm(time);
  }

  /** They acted on something that isn't so. The error comes last, so that it stays on screen. */
  #refuse(ws: WebSocket, error: ErrorReply) {
    this.#show(ws, this.#connected());
    send(ws, { type: 'error', ...error });
  }

  /** Saved first, so nobody ever sees a move that a crash could take back. */
  #commit({ room, ended = [], onlyFor }: Change) {
    this.#save(room);
    if (onlyFor !== undefined) return this.#broadcast(onlyFor);
    const afterwards: (() => void)[] = [];
    for (const ws of this.#sockets()) {
      const viewer = viewerOf(ws);
      const end = ended.find((e) => e.id === viewer?.rejoinId);
      if (!viewer || !end) continue;
      const { playerId, how } = end;
      if (how === 'approved') {
        // The log they have is a spectator's, so they need all of it again.
        setViewer(ws, { playerId, rejoinId: null, logSent: 0 });
        this.#closeExtras(ws, playerId);
      } else {
        setViewer(ws, { ...viewer, rejoinId: null });
        afterwards.push(() => send(ws, { type: 'rejoinEnded', playerId, why: how }));
      }
    }
    this.#broadcast();
    for (const tell of afterwards) tell();
  }

  #save(next: Room) {
    saveRoom(this.ctx.storage, this.#room, next, Date.now());
    this.#room = next;
  }

  /** Ends the requests that nobody can agree to any more. True if there were any, and then everyone is told. */
  #tidyRejoins(): boolean {
    if (!this.#room) return false;
    const tidied = endPointlessRejoins(this.#room, this.#connected(), Date.now());
    if (tidied.ended.length > 0) this.#commit(tidied);
    return tidied.ended.length > 0;
  }

  /** To everyone, or to one player on all their devices. */
  #broadcast(playerId?: number) {
    const connected = this.#connected();
    for (const ws of this.#sockets())
      if (playerId === undefined || viewerOf(ws)?.playerId === playerId) this.#show(ws, connected);
  }

  /** The only way game data leaves the server. */
  #show(ws: WebSocket, connected: Set<number>) {
    const viewer = viewerOf(ws);
    if (!this.#room || !viewer) return;
    const state = roomState(this.#room, viewer, viewer.logSent, connected, Date.now());
    if (!send(ws, state)) return;
    const logSent = state.log.from + state.log.entries.length;
    if (logSent !== viewer.logSent) setViewer(ws, { ...viewer, logSent });
  }

  /** Oldest first. A socket that is closing is still listed by the runtime, but nobody is there any more. */
  #sockets(): WebSocket[] {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws.readyState === WebSocket.OPEN)
      .sort((a, b) => attached(a).order - attached(b).order);
  }

  /** Closes the socket that matters least if the room is full. False if they all belong to players. */
  #makeRoom(): boolean {
    const sockets = this.#sockets();
    if (sockets.length < MAX_SOCKETS) return true;
    const isPlayer = (id: number | null) => this.#room?.players.some((p) => p.id === id);
    const spare =
      sockets.find((ws) => !viewerOf(ws)) ?? sockets.find((ws) => !isPlayer(viewerOf(ws)?.playerId ?? null));
    spare?.close(CLOSE_REPLACED, 'Too many connections to this room');
    return spare !== undefined;
  }

  #closeExtras(ws: WebSocket, playerId: number) {
    const { order } = attached(ws);
    const others = this.#sockets().filter(
      (x) => viewerOf(x)?.playerId === playerId && attached(x).order !== order,
    );
    for (const extra of others.slice(0, -(MAX_SOCKETS_PER_PLAYER - 1))) {
      extra.close(CLOSE_REPLACED, 'Too many connections for this player');
    }
  }

  #connected(): Set<number> {
    const ids = this.#sockets().map((ws) => viewerOf(ws)?.playerId ?? null);
    return new Set(ids.filter((id) => id !== null));
  }

  #disconnected(ws: WebSocket) {
    const playerId = viewerOf(ws)?.playerId ?? null;
    if (playerId !== null && !this.#connected().has(playerId)) this.#broadcast();
  }

  #isFlooding(ws: WebSocket): boolean {
    const now = Date.now();
    const seen = this.#traffic.get(ws);
    const window = seen && now - seen.since < FLOOD.perMs ? seen : { since: now, messages: 0 };
    window.messages++;
    this.#traffic.set(ws, window);
    return window.messages > FLOOD.messages;
  }
}

function parse(data: string | ArrayBuffer) {
  if (typeof data !== 'string' || data.length > MAX_MESSAGE_LENGTH) return null;
  try {
    return clientMessage.safeParse(JSON.parse(data)).data ?? null;
  } catch {
    // Not logged: the error text quotes the message, which may hold a token.
    return null;
  }
}

function send(ws: WebSocket, message: ServerMessage): boolean {
  try {
    ws.send(JSON.stringify(message));
    return true;
  } catch {
    return false; // Closing. The others must still get theirs.
  }
}
