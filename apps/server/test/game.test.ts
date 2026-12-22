import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import type { Json, LogEntry, Param, Seat } from '@root/engine';
import { CLOSE_REPLACED, type RoomState } from '@root/protocol';
import { expect, test, vi } from 'vitest';
import { loadRoom } from '../src/store.ts';
import {
  attackIntoAmbush,
  createRoom,
  type Game,
  get,
  joinRoom,
  play,
  slowHashing,
  startGame,
  stubOf,
  sync,
  Tab,
  until,
} from './helpers.ts';

const DAY = 24 * 60 * 60 * 1000;
const seat = (game: Game, n: number) => game.seats[n] as Tab;
const token = (game: Game, n: number) => game.tokens[n] as string;
const settle = () => new Promise((done) => setTimeout(done, 50));

const query = <T>(code: string, sql: string) =>
  runInDurableObject(stubOf(code), (_, { storage }) => storage.sql.exec(sql).toArray() as T[]);
const count = async (code: string, table: string) =>
  (await query<{ n: number }>(code, `SELECT count(*) AS n FROM ${table}`))[0]?.n;

test('a battle with an off-turn ambush, seen by everyone', async () => {
  const game = await startGame();
  const { attacker, defender, card } = await attackIntoAmbush(game);

  // It is the attacker's turn, but the defender's decision.
  const waiting = game.spectator.latest.view;
  expect(waiting?.turn.seat).toBe(attacker);
  expect(waiting?.waitingOn).toEqual([{ seat: defender, kind: 'battle.ambush', lawRef: '4.3.1' }]);
  expect(seat(game, attacker).latest.view?.decisions).toEqual([]);

  await play(game, defender, `ambush:${card}`);
  await play(game, attacker, 'decline');
  for (const tab of game.all) {
    expect(tab.latest.view?.clearings.find((c) => c.id === 'c6')?.warriors).toEqual({ [defender]: 2 });
    expect(tab.latest.view?.seats[defender]?.score).toBe(2);
    expect(tab.latest.view?.discard).toEqual([card]);
    expect(tab.log).toHaveLength(tab.latest.version + 1);
  }
});

async function handsIn(game: Game) {
  const sql = `SELECT json -> '$.game.state.hands' AS hands FROM meta`;
  const [saved] = await query<{ hands: string }>(game.code, sql);
  return JSON.parse(saved?.hands ?? '') as string[][];
}

/** Where everybody can look at the cards. The only piles in these games are the columns of the Decree. */
const OPEN = ['discard', 'available', 'play', 'pile'];

/** Nobody was ever sent a card that they were not dealt, and that never passed through their hand or the open. */
async function expectSecretsKept(game: Game, dealt: string[][]) {
  const log = await query<{ json: string }>(game.code, 'SELECT json FROM log ORDER BY idx');
  const moves = log
    .map((r) => JSON.parse(r.json) as LogEntry)
    .flatMap((e) => ('events' in e ? e.events : []))
    .filter((e) => e.type === 'cardMoved');
  const viewers: [Seat | null, Tab][] = [
    [0, seat(game, 0)],
    [1, seat(game, 1)],
    [null, game.spectator],
    // Fresh connections, because they are sent the whole log at once.
    [0, await Tab.enter(game.code, token(game, 0))],
    [1, await Tab.enter(game.code, token(game, 1))],
    [null, await Tab.enter(game.code)],
  ];
  for (const [viewer, tab] of viewers) {
    const mayKnow = new Set(viewer === null ? [] : dealt[viewer]);
    for (const m of moves) {
      const seen = [m.from, m.to].some(
        (z) => OPEN.includes(z.zone) || (z.zone === 'hand' && z.seat === viewer),
      );
      if (seen) mayKnow.add(m.card);
    }
    const wire = tab.raw.join('\n');
    const sent = new Set(wire.match(/[a-z-]+-(fox|rabbit|mouse|bird)-\d/g));
    expect([...sent].filter((c) => !mayKnow.has(c))).toEqual([]);
    expect(sent.size).toBeGreaterThan(0);
    expect(wire.match(/"(deck|rng|hands|stack|order|before|tokenHash)":/)).toBeNull();
    expect(game.tokens.some((t) => wire.includes(t))).toBe(false);
    if (viewer === null) expect(wire.includes('"options"')).toBe(false);
  }
}

test('hidden cards never reach the wire', async () => {
  const game = await startGame();
  const dealt = await handsIn(game);
  for (const n of [0, 1]) {
    await play(game, n, 'draw');
    await play(game, n, 'end');
  }
  const { attacker, defender, card } = await attackIntoAmbush(game);
  await play(game, defender, `ambush:${card}`);
  await play(game, attacker, 'decline');
  // Go through the deck, because a reshuffle records the new order.
  const events = () => game.spectator.log.flatMap((e) => ('events' in e ? e.events : []));
  while (!events().some((e) => e.type === 'deckShuffled')) {
    const now = game.seats.findIndex((t) => t.latest.view?.decisions.length);
    await play(game, now, seat(game, now).decision.options.some((o) => o.id === 'draw') ? 'draw' : 'end');
  }
  await expectSecretsKept(game, dealt);
});

test('Marquise against Eyrie: saved after every choice, and hidden cards stay hidden', async () => {
  const game = await startGame(['Ann', 'Bob'], ['marquise', 'eyrie']);
  const dealt = await handsIn(game);
  const { view } = game.spectator.latest;
  expect(view?.seats.map((s) => s.faction).toSorted()).toEqual(['eyrie', 'marquise']);
  expect(view?.targetScore).toBe(30);
  for (let i = 0; i < 80; i++) {
    const now = game.seats.findIndex((t) => t.latest.view?.decisions.length);
    // The first option, except that a turn goes on for as long as it can.
    const { options } = seat(game, now).decision;
    const option = options.find((o) => o.action !== 'end' && !o.causesTurmoil) ?? options[0];
    if (!option) throw new Error('nothing to choose');
    await play(game, now, option.id, firstParam(option.param));
    if (i === 40) await evictDurableObject(stubOf(game.code));
  }
  expect(game.spectator.latest.view?.turn.number).toBeGreaterThan(2);
  await expectSecretsKept(game, dealt);
});

function firstParam(param: Param | undefined): Json | undefined {
  switch (param?.type) {
    case 'count':
      return param.min;
    case 'subset':
      return param.of.slice(0, param.size);
    case 'allocate': {
      let left = param.total;
      const chosen: Record<string, number> = {};
      for (const [key, max] of Object.entries(param.max)) {
        const n = Math.min(left, max);
        if (n > 0) chosen[key] = n;
        left -= n;
      }
      return chosen;
    }
  }
}

test('a token brings back the same seat and the whole log', async () => {
  const game = await startGame();
  await play(game, 0, 'recruit');
  const old = seat(game, 0);
  const me = old.latest.you;
  const isHere = (t: Tab) => t.latest.players.find((p) => p.id === me)?.connected;

  const second = await Tab.enter(game.code, token(game, 0));
  old.close();
  await settle();
  expect(isHere(game.spectator)).toBe(true); // still here in the other tab
  second.close();
  await until(() => !isHere(game.spectator));

  const back = await Tab.enter(game.code, token(game, 0));
  expect(back.latest.you).toBe(me);
  expect(back.latest.view).toEqual(old.latest.view);
  expect(back.latest.log.from).toBe(0);
  expect(back.log).toEqual(old.log);
  await until(() => isHere(game.spectator) === true);
  expect(isHere(seat(game, 1))).toBe(true);
});

test('a player counts as away while their socket is still closing', async () => {
  const { code } = await startGame();
  await runInDurableObject(stubOf(code), (room, ctx) => {
    const playerIdOf = (w: WebSocket) => w.deserializeAttachment().viewer?.playerId;
    const [ws, other] = ctx.getWebSockets().filter(playerIdOf) as [WebSocket, WebSocket];
    ws.close();
    // Over a real network it is still listed when the room hears about it.
    expect(ctx.getWebSockets()).toContain(ws);
    const sent = vi.spyOn(other, 'send');
    room.webSocketClose(ws);
    const { players }: RoomState = JSON.parse(String(sent.mock.lastCall?.[0]));
    expect(players.find((p) => p.id === playerIdOf(ws))?.connected).toBe(false);
  });
});

test('the server answers when a browser closes its socket', async () => {
  const { code } = await startGame();
  await runInDurableObject(stubOf(code), (room, ctx) => {
    const [ws] = ctx.getWebSockets() as [WebSocket];
    const close = vi.spyOn(ws, 'close');
    room.webSocketClose(ws);
    expect(close).toHaveBeenCalledOnce();
  });
});

test('two tabs of one player both stay up to date, and get only new log entries', async () => {
  const game = await startGame();
  const second = await Tab.enter(game.code, token(game, 0));
  await play(game, 0, 'recruit');
  await sync([second], 1);
  expect(second.latest.view).toEqual(seat(game, 0).latest.view);
  expect(second.latest.log).toMatchObject({ from: 1, entries: [{ type: 'step', version: 1, seat: 0 }] });
  expect(second.log).toEqual(seat(game, 0).log);
});

test('a game survives eviction, in the middle of a battle and with sockets open', async () => {
  const game = await startGame();
  const { attacker, defender, card } = await attackIntoAmbush(game);
  const before = seat(game, defender).latest;
  await runInDurableObject(stubOf(game.code), (room) => Object.assign(room, { marked: true }));
  await evictDurableObject(stubOf(game.code));
  expect(await runInDurableObject(stubOf(game.code), (room) => 'marked' in room)).toBe(false);

  const back = await Tab.enter(game.code, token(game, defender));
  expect(back.latest.view).toEqual(before.view);
  expect(back.log).toEqual(seat(game, defender).log);
  // The tabs that were open before still know who they are and which entries they have.
  await play(game, defender, `ambush:${card}`);
  expect(seat(game, attacker).latest.log).toMatchObject({ from: before.version + 1 });
  expect(seat(game, attacker).latest.log.entries).toHaveLength(1);
  await sync([back], before.version + 1);
});

test('a move that cannot be saved is not shown to anyone', async () => {
  const game = await startGame();
  await query(game.code, 'ALTER TABLE log RENAME TO log_away');
  seat(game, 0).choose('recruit');
  expect(await seat(game, 0).error()).toMatchObject({ error: 'refused' });
  await settle();
  for (const tab of game.all)
    expect(tab.messages.every((m) => m.type !== 'state' || m.version === 0)).toBe(true);
  await query(game.code, 'ALTER TABLE log_away RENAME TO log');
  expect(await count(game.code, 'snapshots')).toBe(0); // the first half was rolled back
  await play(game, 0, 'recruit');
});

test('a bad token is an error, not a seat among the spectators', async () => {
  const game = await startGame();
  const tab = await Tab.open(game.code);
  for (const bad of ['', 'nonsense', token(game, 0).slice(1)]) {
    tab.send({ type: 'hello', token: bad });
    expect(await tab.next()).toEqual({ type: 'error', error: 'bad-token' });
  }
  tab.send({ type: 'undo', expectedVersion: 0, mode: 'free' });
  expect(await tab.next()).toMatchObject({ type: 'error', error: 'bad-message' });
  await play(game, 0, 'recruit');
  await settle();
  expect(tab.messages).toHaveLength(4); // errors only, no game

  tab.send({ type: 'hello', token: token(game, 0) });
  expect((await tab.state()).you).toBe(seat(game, 0).latest.you);
});

test('nothing is accepted before hello, but it can follow right behind', async () => {
  using _slow = slowHashing();
  const code = await createRoom();
  const { token } = await joinRoom(code, 'Ann');
  const tab = await Tab.open(code);
  tab.chooseFaction('orange');
  expect(await tab.next()).toMatchObject({ type: 'error', error: 'bad-message' });
  tab.send({ type: 'hello', token });
  tab.chooseFaction('blue');
  const { you, players } = await tab.state((s) => s.players[0]?.faction === 'blue');
  expect(players[0]?.id).toBe(you);
  expect(tab.messages.filter((m) => m.type === 'error')).toHaveLength(1);
});

test('stale, foreign and illegal intents change nothing', async () => {
  const game = await startGame();
  const intent = { decisionId: seat(game, 0).decision.id, optionId: 'recruit' };
  const detail = async (tab: Tab, change: object) => {
    tab.send(JSON.stringify({ type: 'intent', intent: { ...intent, ...change } }));
    const error = await tab.error();
    expect(error.error).toBe('refused');
    return error.detail;
  };
  expect(await detail(seat(game, 1), {})).toBe('not-your-decision');
  expect(await detail(seat(game, 0), { optionId: 'win' })).toBe('illegal-option');
  expect(await detail(seat(game, 0), { param: 3 })).toBe('illegal-param');
  game.spectator.send({ type: 'intent', intent });
  expect(await game.spectator.error()).toMatchObject({ error: 'not-a-player' });

  // A double click: the second one arrives too late.
  seat(game, 0).choose('recruit');
  seat(game, 0).choose('recruit');
  expect(await seat(game, 0).error()).toMatchObject({ error: 'refused', detail: 'stale' });
  await sync(game.all, 1);
  expect(game.spectator.latest.view?.seats[0]?.supply.warrior).toBe(7);
});

test('bad messages get an error and do no harm', async () => {
  const game = await startGame();
  const tab = seat(game, 0);
  const bad = [
    '{"type":',
    'null',
    '[]',
    '{"type":"cheat"}',
    '{"type":"answerUndo","requestId":"1","approve":true}',
    `{"type":"intent","intent":{"decisionId":"0.0","optionId":"end","param":${'['.repeat(1900)}${']'.repeat(1900)}}}`,
    JSON.stringify({ type: 'hello', padding: 'x'.repeat(5000) }),
    new ArrayBuffer(8),
  ];
  for (const message of bad) {
    tab.send(message);
    expect((await tab.error()).error).toMatch(/^(bad-message|refused)$/);
  }
  await play(game, 0, 'recruit');
});

test('a flood closes the socket that sends it, and only that one', async () => {
  const game = await startGame();
  const tab = await Tab.enter(game.code);
  for (let i = 0; i < 80; i++) tab.send('x');
  await until(() => tab.closed !== null);
  expect(tab.closed).toBe(1008);
  await play(game, 0, 'recruit');
});

test('a full room makes way for newcomers, but never at the cost of a player', async () => {
  const code = await createRoom();
  const { token } = await joinRoom(code, 'Ann');
  const ann = await Tab.enter(code, token);
  const watchers = await Promise.all(Array.from({ length: 37 }, () => Tab.enter(code)));
  const silent = [await Tab.open(code), await Tab.open(code)];
  const isClosed = (tab: Tab | undefined) => until(() => tab?.closed === CLOSE_REPLACED);

  const newcomers = [await Tab.enter(code)];
  await isClosed(silent[0]);
  expect(silent[1]?.closed).toBeNull();
  newcomers.push(await Tab.enter(code));
  await isClosed(silent[1]);
  await evictDurableObject(stubOf(code)); // the order of arrival is kept
  newcomers.push(await Tab.enter(code), await Tab.enter(code));
  await until(() => watchers.filter((w) => w.closed === CLOSE_REPLACED).length === 2);
  expect([ann, ...newcomers].map((t) => t.closed)).toEqual([null, null, null, null, null]);
  ann.send({ type: 'start' });
  expect((await ann.error()).error).toBe('not-enough-players');
});

test('a player has at most five sockets, and the newest stay', async () => {
  const game = await startGame();
  const tabs = [seat(game, 0)];
  for (let i = 0; i < 6; i++) tabs.push(await Tab.enter(game.code, token(game, 0)));
  await until(() => tabs.filter((t) => t.closed !== null).length === 2);
  expect(tabs.map((t) => t.closed)).toEqual([
    CLOSE_REPLACED,
    CLOSE_REPLACED,
    ...Array.from({ length: 5 }, () => null),
  ]);
  const last = tabs.at(-1) as Tab;
  last.choose('recruit');
  await sync([last, game.spectator, seat(game, 1)], 1);
  expect(game.spectator.latest.players.every((p) => p.connected)).toBe(true);
  expect(seat(game, 1).closed).toBeNull();
});

test('undo is free for your own latest action', async () => {
  const game = await startGame();
  expect(seat(game, 0).latest.undo).toEqual({ mode: 'none', request: null });
  await play(game, 0, 'recruit');
  expect(seat(game, 0).latest.undo.mode).toBe('free');
  expect(seat(game, 1).latest.undo.mode).toBe('none');
  expect(await count(game.code, 'snapshots')).toBe(1);

  seat(game, 0).undo();
  await sync(game.all, 2);
  expect(game.spectator.latest.view?.seats[0]?.supply.warrior).toBe(8);
  expect(game.spectator.log.at(-1)).toEqual({
    type: 'undo',
    version: 2,
    seat: 0,
    toVersion: 0,
    agreed: false,
  });
  expect(await count(game.code, 'snapshots')).toBe(0);
  await play(game, 0, 'recruit');
});

test('undoing a draw needs everyone, and the request survives eviction', async () => {
  const game = await startGame(['Ann', 'Bob', 'Cat']);
  await play(game, 0, 'draw');
  expect(seat(game, 0).latest.undo.mode).toBe('ask');
  seat(game, 0).undo();
  await until(() => game.all.every((t) => t.latest.undo.request !== null));
  expect(game.spectator.latest.undo.request).toEqual({ id: 1, by: 0, approvals: [] });
  await evictDurableObject(stubOf(game.code));

  seat(game, 1).send({ type: 'answerUndo', requestId: 1, approve: true });
  await until(() => game.spectator.latest.undo.request?.approvals.length === 1);
  expect(game.spectator.latest.version).toBe(1);
  seat(game, 1).send({ type: 'answerUndo', requestId: 1, approve: true }); // one vote each
  expect(await seat(game, 1).error()).toMatchObject({ error: 'refused', detail: 'no-request' });
  seat(game, 2).send({ type: 'answerUndo', requestId: 1, approve: true });
  await sync(game.all, 2);
  expect(game.spectator.latest.view?.seats[0]?.handCount).toBe(3);
  expect(game.spectator.log.at(-1)).toMatchObject({ type: 'undo', agreed: true });
});

test('an undo that no longer means what the button said is refused', async () => {
  const game = await startGame();
  const tab = seat(game, 0);
  const refused = async (expectedVersion: number, mode: 'free' | 'ask') => {
    tab.send({ type: 'undo', expectedVersion, mode });
    expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'stale' });
  };
  await play(game, 0, 'recruit');
  await refused(0, 'free');
  await refused(1, 'ask');
  await play(game, 0, 'draw');
  await refused(2, 'free');
  expect(tab.latest).toMatchObject({ version: 2, undo: { request: null } });
  tab.undo();
  await until(() => tab.latest.undo.request !== null);
});

test('a refused action brings the screen up to date, and then says why', async () => {
  const game = await startGame();
  await play(game, 0, 'draw');
  seat(game, 0).undo();
  const ben = seat(game, 1);
  await until(() => ben.latest.undo.request !== null);
  await query(game.code, `UPDATE meta SET json = json_set(json, '$.game.undo.expiresAt', 1)`);
  await evictDurableObject(stubOf(game.code));

  const before = ben.messages.length;
  ben.send({ type: 'answerUndo', requestId: 1, approve: true });
  await until(() => ben.messages.length === before + 2);
  expect(ben.messages.slice(before)).toMatchObject([
    { type: 'state', version: 1, undo: { request: null }, log: { from: 2, entries: [] } },
    { type: 'error', error: 'refused', detail: 'no-request' },
  ]);
});

test('one refusal ends an undo request', async () => {
  const game = await startGame();
  await play(game, 0, 'draw');
  seat(game, 0).undo();
  await until(() => seat(game, 1).latest.undo.request !== null);
  seat(game, 1).send({ type: 'answerUndo', requestId: 1, approve: false });
  await until(() => game.all.every((t) => t.latest.undo.request === null));
  expect(game.spectator.latest.version).toBe(1);
});

test('every position is kept, few are loaded, and a move writes few rows', async () => {
  const game = await startGame();
  const written = await runInDurableObject(stubOf(game.code), (_, { storage }) => {
    const rows = { total: 0 };
    const { sql } = storage;
    const exec = sql.exec.bind(sql);
    Object.defineProperty(sql, 'exec', {
      value: (query: string, ...bindings: unknown[]) => {
        const cursor = exec(query, ...bindings);
        rows.total += cursor.rowsWritten;
        return cursor;
      },
    });
    return rows;
  });
  for (let i = 0; i < 50; i++) {
    const now = game.spectator.latest.view?.waitingOn[0]?.seat ?? 0;
    const { options } = seat(game, now).decision;
    const move = options.find((o) => o.action === 'move');
    await play(game, now, move?.id ?? 'end', move && 1);
  }
  expect(await count(game.code, 'snapshots')).toBe(50);
  expect(await count(game.code, 'log')).toBe(51);
  expect(written.total).toBe(50 * 3); // meta, snapshot and log each time

  await evictDurableObject(stubOf(game.code));
  await Tab.enter(game.code);
  const loaded = await runInDurableObject(stubOf(game.code), (_, { storage }) =>
    loadRoom(storage.sql)?.session?.history.map((h) => h.version),
  );
  expect(loaded).toEqual(Array.from({ length: 40 }, (_, i) => i + 10));
});

/** Asks for a position and waits for it. */
async function lookBack(tab: Tab, version: number) {
  const before = tab.messages.length;
  tab.send({ type: 'lookBack', version });
  await until(() => tab.messages.length > before);
  const reply = tab.messages.at(-1);
  if (reply?.type !== 'past') throw new Error(`expected the past, got ${reply?.type}`);
  return reply;
}

test('looking back shows what the same seat saw then, and tells nobody else', async () => {
  const game = await startGame();
  const seen = game.all.map((tab) => [tab.latest]);
  for (const [who, option] of [
    [0, 'draw'],
    [0, 'recruit'],
    [0, 'end'],
    [1, 'draw'],
  ] as const) {
    await play(game, who, option);
    game.all.forEach((tab, i) => {
      seen[i]?.push(tab.latest);
    });
  }
  await evictDurableObject(stubOf(game.code));
  const all = [
    await Tab.enter(game.code, token(game, 0)),
    await Tab.enter(game.code, token(game, 1)),
    await Tab.enter(game.code),
  ];
  const order = [seat(game, 0), seat(game, 1), game.spectator].map((tab) => game.all.indexOf(tab));
  for (const [i, tab] of all.entries()) {
    for (const [version, then] of (seen[order[i] as number] ?? []).entries()) {
      const told = all.map((t) => t.messages.length);
      expect(await lookBack(tab, version)).toEqual({
        type: 'past',
        version,
        view: { ...then.view, decisions: [] },
      });
      expect(all.map((t) => t.messages.length)).toEqual(told.map((n, k) => (k === i ? n + 1 : n)));
    }
  }
});

test('what was taken back is gone, and the next position that exists is shown', async () => {
  const game = await startGame();
  await play(game, 0, 'recruit');
  seat(game, 0).undo();
  await sync(game.all, 2);
  await play(game, 0, 'draw');
  expect((await lookBack(game.spectator, 0)).version).toBe(2);
  expect((await lookBack(game.spectator, 1)).view.seats[0]?.supply.warrior).toBe(8);
  // Later than now is now.
  expect((await lookBack(game.spectator, 99)).version).toBe(3);
});

test('a game from other rules can be watched but not played', async () => {
  const game = await startGame();
  await play(game, 0, 'recruit');
  await query(game.code, `UPDATE meta SET json = json_set(json, '$.game.state.rulesVersion', 'older')`);
  await evictDurableObject(stubOf(game.code));
  const tab = await Tab.enter(game.code, token(game, 0));
  expect(tab.latest.view?.seats[0]?.supply.warrior).toBe(7);
  expect(tab.latest).toMatchObject({ readOnly: true, undo: { mode: 'none' } });
  tab.choose('recruit');
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: expect.stringContaining('version') });

  await query(game.code, `UPDATE meta SET json = json_remove(json, '$.game.state.seats')`);
  await evictDurableObject(stubOf(game.code));
  expect((await Tab.enter(game.code)).latest).toMatchObject({ status: 'playing', view: null });
});

test('a room is deleted 90 days after its last change', async () => {
  const game = await startGame();
  const stub = stubOf(game.code);
  const alarm = () => runInDurableObject(stub, (_, { storage }) => storage.getAlarm());
  const setAt = await alarm();
  expect(setAt).toBeGreaterThan(Date.now() + 89 * DAY);
  await play(game, 0, 'recruit');
  expect(await alarm()).toBe(setAt); // moves don't touch it

  const changed = Date.now() - 30 * DAY;
  await query(game.code, `UPDATE meta SET changed = ${changed}`);
  await runDurableObjectAlarm(stub);
  expect(await alarm()).toBe(changed + 90 * DAY);

  await query(game.code, `UPDATE meta SET changed = ${Date.now() - 91 * DAY}`);
  // A clean-up that fails leaves everything as it was, so that the next attempt can do it.
  await runInDurableObject(stub, async (room, { storage }) => {
    Object.defineProperty(storage, 'deleteAll', {
      configurable: true,
      value: () => Promise.reject(new Error('disk trouble')),
    });
    await expect(room.alarm()).rejects.toThrow('disk trouble');
    Reflect.deleteProperty(storage, 'deleteAll');
  });
  expect((await Tab.enter(game.code)).latest.version).toBe(1);
  await runDurableObjectAlarm(stub);
  await until(() => game.all.every((t) => t.closed !== null));
  expect(await query(game.code, 'SELECT name FROM sqlite_master')).toEqual([]);
  expect(await alarm()).toBeNull();
  expect((await get(`/api/rooms/${game.code}/ws`)).status).toBe(404);
});
