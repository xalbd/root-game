import { env, exports } from 'cloudflare:workers';
import { type FactionId, type Json, OFFERED_FACTIONS, TOY_FACTIONS } from '@root/engine';
import type {
  ClientMessage,
  CreateRoomReply,
  ErrorCode,
  JoinReply,
  RoomState,
  ServerMessage,
} from '@root/protocol';
import { vi } from 'vitest';

/** The simplest rules there are, so that these tests are about the server and not about a faction. */
OFFERED_FACTIONS.push(...TOY_FACTIONS);

const SITE = 'https://root.test';
/** Each request comes from a new address, so that tests do not use up a shared allowance. */
let address = 0;

export const get = (path: string, headers: Record<string, string> = {}) =>
  exports.default.fetch(
    new Request(SITE + path, { headers: { 'CF-Connecting-IP': `test-${address++}`, ...headers } }),
  );

export const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  exports.default.fetch(
    new Request(SITE + path, {
      method: 'POST',
      headers: { 'CF-Connecting-IP': `test-${address++}`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
    }),
  );

export const createRoom = async () => (await (await post('/api/rooms')).json<CreateRoomReply>()).code;
export const joinRoom = async (code: string, name: string) =>
  (await post(`/api/rooms/${code}/players`, { name })).json<JoinReply>();
export const stubOf = (code: string) => env.ROOMS.getByName(code);

/** A browser tab. It keeps every raw message, and puts the log together the way a real client does. */
export class Tab {
  readonly raw: string[] = [];
  readonly messages: ServerMessage[] = [];
  readonly log: RoomState['log']['entries'] = [];
  closed: number | null = null;
  readonly #ws: WebSocket;
  #read = 0;

  constructor(ws: WebSocket) {
    this.#ws = ws;
    ws.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data as string) as ServerMessage;
      this.raw.push(data as string);
      this.messages.push(message);
      if (message.type === 'state') this.log.splice(message.log.from, Infinity, ...message.log.entries);
    });
    ws.addEventListener('close', (e) => {
      this.closed = e.code;
    });
    ws.accept();
  }

  static async open(code: string, headers: Record<string, string> = {}) {
    const response = await get(`/api/rooms/${code}/ws`, { Upgrade: 'websocket', ...headers });
    if (!response.webSocket) throw new Error(`refused: ${response.status} ${await response.text()}`);
    return new Tab(response.webSocket);
  }

  /** Opens the room and says hello. */
  static async enter(code: string, token?: string) {
    const tab = await Tab.open(code);
    tab.send({ type: 'hello', ...(token === undefined ? {} : { token }) });
    await tab.next();
    return tab;
  }

  send(message: ClientMessage | string | ArrayBuffer) {
    const isRaw = typeof message === 'string' || message instanceof ArrayBuffer;
    this.#ws.send(isRaw ? message : JSON.stringify(message));
  }

  chooseFaction(faction: FactionId | null) {
    this.send({ type: 'chooseFaction', faction });
  }

  close() {
    this.#ws.close(1000);
  }

  /** The next message not yet looked at. */
  async next(): Promise<ServerMessage> {
    await until(() => this.messages.length > this.#read);
    return this.messages[this.#read++] as ServerMessage;
  }

  /** Wait for a state that fits, skipping others. */
  async state(fits: (s: RoomState) => boolean = () => true): Promise<RoomState> {
    for (;;) {
      const m = await this.next();
      if (m.type === 'state' && fits(m)) return m;
    }
  }

  async error(): Promise<{ error: ErrorCode; detail?: string }> {
    for (;;) {
      const m = await this.next();
      if (m.type === 'error') return m;
    }
  }

  get latest(): RoomState {
    const m = this.messages.findLast((x) => x.type === 'state');
    if (!m) throw new Error('no state yet');
    return m;
  }

  get decision() {
    const d = this.latest.view?.decisions[0];
    if (!d) throw new Error('nothing to decide');
    return d;
  }

  /** Presses the button as it is on screen now. */
  undo() {
    const { version, undo } = this.latest;
    this.send({ type: 'undo', expectedVersion: version, mode: undo.mode === 'ask' ? 'ask' : 'free' });
  }

  choose(optionId: string, param?: Json) {
    this.send({
      type: 'intent',
      intent: {
        decisionId: this.decision.id,
        optionId,
        ...(param === undefined ? {} : { param }),
      },
    });
  }
}

export async function until(ready: () => boolean) {
  for (let i = 0; !ready(); i++) {
    if (i > 400) throw new Error('waited too long');
    await new Promise((done) => setTimeout(done, 5));
  }
}

/** A started game: `seats` are the players' tabs in seat order. */
export async function startGame(names = ['Ann', 'Bob'], factions = TOY_FACTIONS) {
  const code = await createRoom();
  const joined: JoinReply[] = [];
  for (const name of names) joined.push(await joinRoom(code, name));
  const tabs = await Promise.all(joined.map((j) => Tab.enter(code, j.token)));
  const spectator = await Tab.enter(code);
  for (const [i, tab] of tabs.entries()) tab.chooseFaction(factions[i] ?? null);
  await until(() => tabs[0]?.latest.players.every((p) => p.faction) ?? false);
  tabs[0]?.send({ type: 'start' });
  await sync([...tabs, spectator], 0, 'playing');
  const seatOf = (id: number) => tabs[0]?.latest.players.find((p) => p.id === id)?.seat ?? -1;
  const seats: Tab[] = [];
  const tokens: string[] = [];
  joined.forEach((j, i) => {
    seats[seatOf(j.playerId)] = tabs[i] as Tab;
    tokens[seatOf(j.playerId)] = j.token;
  });
  return { code, seats, tokens, spectator, all: [...tabs, spectator] };
}
export type Game = Awaited<ReturnType<typeof startGame>>;

/** Wait until every tab shows this version. */
export const sync = (tabs: Tab[], version: number, status?: RoomState['status']) =>
  until(() =>
    tabs.every((t) => t.latest.version === version && (status === undefined || t.latest.status === status)),
  );

/** One seat chooses, and everyone sees it. */
export async function play(game: Game, seat: number, optionId: string, param?: Json) {
  const tab = game.seats[seat] as Tab;
  const version = tab.latest.version + 1;
  tab.choose(optionId, param);
  await sync(game.all, version);
}

/** Play until the seat to act could win an ambush on the other in the clearing they share, then attack there. */
export async function attackIntoAmbush(game: Game) {
  for (;;) {
    const seat = game.seats.findIndex((t) => (t.latest.view?.decisions.length ?? 0) > 0);
    const attacker = game.seats[seat] as Tab;
    const defender = game.seats[1 - seat] as Tab;
    const card = defender.latest.view?.hand.find((c) => /^ambush-(fox|bird)-/.test(c));
    const canAct = attacker.decision.options.length > 1;
    if (card && canAct) {
      await play(game, seat, `battle:c6:${1 - seat}`);
      return { attacker: seat, defender: 1 - seat, card };
    }
    await play(game, seat, canAct ? 'draw' : 'end');
  }
}

/** Hashing is normally too quick for another message to slip in while it runs. This gives them the chance. */
export function slowHashing() {
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  return vi.spyOn(crypto.subtle, 'digest').mockImplementation(async (...args) => {
    await new Promise((done) => setTimeout(done, 20));
    return digest(...args);
  });
}
