import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { TOY_FACTIONS } from '@root/engine';
import type { RoomState, ServerMessage } from '@root/protocol';
import { expect, test } from 'vitest';
import { act, askToRejoin, join, newRoom, type Outcome, type Room } from '../src/room.ts';
import {
  createRoom,
  type Game,
  joinRoom,
  play,
  slowHashing,
  startGame,
  stubOf,
  sync,
  Tab,
  until,
} from './helpers.ts';

const HOUR = 60 * 60 * 1000;
const three = ['Ann', 'Ben', 'Cat'];
const seat = (game: Game, n: number) => game.seats[n] as Tab;
const oldToken = (game: Game, n: number) => game.tokens[n] as string;
const idOf = (game: Game, n: number) =>
  game.spectator.latest.players.find((p) => p.seat === n)?.id ?? expect.fail('no such seat');
const isHere = (tab: Tab, id: number) => tab.latest.players.find((p) => p.id === id)?.connected;
const settle = () => new Promise((done) => setTimeout(done, 50));

const query = <T>(code: string, sql: string) =>
  runInDurableObject(stubOf(code), (_, { storage }) => storage.sql.exec(sql).toArray() as T[]);
const setMeta = async (code: string, path: string, json: unknown) => {
  await query(code, `UPDATE meta SET json = json_set(json, '${path}', json('${JSON.stringify(json)}'))`);
  await evictDurableObject(stubOf(code));
};
const alarmOf = (code: string) => runInDurableObject(stubOf(code), (_, { storage }) => storage.getAlarm());

/** The browser that knew this player's token is gone. */
async function lose(game: Game, n: number) {
  seat(game, n).close();
  game.all = game.all.filter((t) => t !== seat(game, n));
  await until(() => game.all.every((t) => !isHere(t, idOf(game, n))));
}

const messageOf = <T extends ServerMessage['type']>(tab: Tab, type: T) =>
  tab.messages.findLast((m): m is Extract<ServerMessage, { type: T }> => m.type === type);

/** Someone opens the plain room link and asks for this player's seat. */
async function ask(game: Game, n: number) {
  const tab = await Tab.enter(game.code);
  tab.send({ type: 'askToRejoin', playerId: idOf(game, n) });
  const { rejoin } = await tab.state((s) => s.rejoin.mine !== null);
  const token = messageOf(tab, 'rejoinAsked')?.token ?? expect.fail('no token');
  return { tab, token, id: rejoin.mine?.id ?? -1 };
}

async function answer(tab: Tab, requestId: number, approve: boolean) {
  await until(() => tab.latest.rejoin.toAnswer.some((r) => r.id === requestId));
  tab.send({ type: 'answerRejoin', requestId, approve });
}

const endOf = async (tab: Tab) => {
  await until(() => messageOf(tab, 'rejoinEnded') !== undefined);
  return messageOf(tab, 'rejoinEnded')?.why;
};

async function expectDead(code: string, token: string) {
  const tab = await Tab.open(code);
  tab.send({ type: 'hello', token });
  expect(await tab.next()).toEqual({ type: 'error', error: 'bad-token' });
}

async function refusal(tab: Tab) {
  const { error, detail } = await tab.error();
  return detail ?? error;
}

const withoutRejoin = ({ rejoin: _, log: __, ...rest }: RoomState) => rest;

test('someone who lost their token gets their seat back when another player agrees', async () => {
  const game = await startGame();
  await play(game, 0, 'draw'); // seat 0 now has a card that only they know about, and still has to act
  const { hand, decisions } = seat(game, 0).latest.view ?? expect.fail();
  const log = [...seat(game, 0).log];
  await lose(game, 0);

  const { tab, token, id } = await ask(game, 0);
  expect(token).toMatch(/^[0-9a-f]{48}$/);
  await answer(seat(game, 1), id, true);
  const state = await tab.state((s) => s.you !== null);
  expect(state.you).toBe(idOf(game, 0));
  expect(state.view).toMatchObject({ hand, decisions });
  expect(state.rejoin).toEqual({ mine: null, toAnswer: [] });
  const line = { type: 'rejoin', version: 1, seat: 0, by: 1 };
  expect(tab.log).toEqual([...log, line]);
  await until(() => isHere(game.spectator, idOf(game, 0)) === true);
  expect(seat(game, 1).latest.rejoin.toAnswer).toEqual([]);
  for (const other of [seat(game, 1), game.spectator]) expect(other.log.at(-1)).toEqual(line);

  await expectDead(game.code, oldToken(game, 0));
  expect((await Tab.enter(game.code, token)).latest.view?.hand).toEqual(hand);
  tab.choose('recruit');
  await sync([tab, seat(game, 1), game.spectator], 2);
});

test('until somebody agrees, the one who asks is sent nothing more than a spectator', async () => {
  const game = await startGame(three);
  await play(game, 0, 'draw');
  const secrets = seat(game, 0).latest.view?.hand ?? [];
  expect(secrets).toHaveLength(4);
  await play(game, 0, 'end');
  await lose(game, 0);
  const { tab, token, id } = await ask(game, 0);
  const second = await Tab.enter(game.code, token);
  expect(second.latest.rejoin.mine).toEqual({ id, playerId: idOf(game, 0) });
  // The game goes on.
  game.all.push(tab, second);
  await play(game, 1, 'draw');
  for (const message of [
    { type: 'intent', intent: { decisionId: '3.0', optionId: 'end' } },
    { type: 'undo', expectedVersion: 3, mode: 'ask' },
    { type: 'answerRejoin', requestId: id, approve: true },
  ] as const) {
    tab.send(message);
    expect((await tab.error()).error).toBe('not-a-player');
  }

  for (const asker of [tab, second]) {
    const states = asker.messages.filter((m) => m.type === 'state');
    expect(states.length).toBeGreaterThan(0);
    for (const s of states) {
      expect(s).toMatchObject({ you: null, view: { you: null, hand: [], decisions: [] } });
      expect(s.rejoin.toAnswer).toEqual([]);
      expect(s.undo.mode).toBe('none');
    }
    expect(withoutRejoin(asker.latest)).toEqual(withoutRejoin(game.spectator.latest));
    expect(asker.log).toEqual(game.spectator.log);
    const wire = asker.raw.join('\n');
    expect(secrets.filter((card) => wire.includes(card))).toEqual([]);
    expect(wire).not.toMatch(/"(options|deck|hands|tokenHash)":/);
  }
});

test('only other players hear of a request, and only the one who asked is sent the token', async () => {
  const game = await startGame(three);
  await lose(game, 0);
  const bystander = await Tab.enter(game.code);
  const { tab, token, id } = await ask(game, 0);
  const request = { id, playerId: idOf(game, 0) };
  for (const n of [1, 2]) {
    await until(() => seat(game, n).latest.rejoin.toAnswer.length > 0);
    expect(seat(game, n).latest.rejoin).toEqual({ mine: null, toAnswer: [request] });
  }
  expect(tab.latest.rejoin).toEqual({ mine: request, toAnswer: [] });
  const others = [...game.all, bystander, await Tab.enter(game.code)];
  for (const t of [bystander, others.at(-1)]) {
    expect(t?.messages.every((m) => m.type === 'state' && !m.rejoin.mine && !m.rejoin.toAnswer.length)).toBe(
      true,
    );
  }
  expect(others.some((t) => t.raw.join().includes(token))).toBe(false);
  expect(tab.raw.filter((text) => text.includes(token))).toHaveLength(1);
  const [saved] = await query<{ json: string }>(game.code, 'SELECT json FROM meta');
  expect(saved?.json).toContain('"rejoins":[{');
  expect(saved?.json).not.toContain(token);
});

test('spectators and those who ask have no say, not even about each other', async () => {
  const game = await startGame(['Ann', 'Ben', 'Cat', 'Dan']);
  await lose(game, 0);
  await lose(game, 1);
  const first = await ask(game, 0);
  const second = await ask(game, 1);
  for (const { tab } of [first, second, { tab: game.spectator }]) {
    for (const { id } of [first, second]) {
      tab.send({ type: 'answerRejoin', requestId: id, approve: true });
      expect(await refusal(tab)).toBe('not-a-player');
    }
  }

  // Whoever got one seat can't use it to say yes to a request that was already open: it may be their own.
  await answer(seat(game, 2), first.id, true);
  await first.tab.state((s) => s.you !== null);
  expect(first.tab.latest.rejoin.toAnswer).toEqual([]);
  first.tab.send({ type: 'answerRejoin', requestId: second.id, approve: true });
  expect(await refusal(first.tab)).toBe('no-rejoin');
  expect(second.tab.latest.you).toBeNull();
  await answer(seat(game, 3), second.id, true);
  expect((await second.tab.state((s) => s.you !== null)).you).toBe(idOf(game, 1));
});

test('a refusal ends the request and its token, and they may ask again', async () => {
  const game = await startGame(three);
  await lose(game, 0);
  const { tab, token, id } = await ask(game, 0);
  await answer(seat(game, 1), id, false);
  expect(await endOf(tab)).toBe('declined');
  expect(tab.latest).toMatchObject({ you: null, rejoin: { mine: null } });
  await until(() => seat(game, 2).latest.rejoin.toAnswer.length === 0);
  await expectDead(game.code, token);
  seat(game, 2).send({ type: 'answerRejoin', requestId: id, approve: true }); // too late
  expect(await refusal(seat(game, 2))).toBe('no-rejoin');

  tab.send({ type: 'askToRejoin', playerId: idOf(game, 0) });
  await until(() => tab.latest.rejoin.mine !== null);
  const again = tab.latest.rejoin.mine?.id ?? -1;
  expect(again).not.toBe(id);
  await answer(seat(game, 2), again, true);
  await tab.state((s) => s.you !== null);
  // A refused request leaves nothing in the log.
  expect(game.spectator.log.filter((e) => e.type === 'rejoin')).toHaveLength(1);
});

test('a request can be cancelled, by the one who made it', async () => {
  const game = await startGame();
  await lose(game, 0);
  const { tab, token } = await ask(game, 0);
  game.spectator.send({ type: 'cancelRejoin' });
  expect(await refusal(game.spectator)).toBe('no-rejoin');
  tab.send({ type: 'cancelRejoin' });
  expect(await endOf(tab)).toBe('cancelled');
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 0);
  await expectDead(game.code, token);
});

test('what cannot be asked for', async () => {
  const game = await startGame(three);
  await lose(game, 0);
  const tab = await Tab.enter(game.code);
  const tryFor = (t: Tab, playerId: number) => {
    t.send({ type: 'askToRejoin', playerId });
    return refusal(t);
  };
  expect(await tryFor(tab, idOf(game, 1))).toBe('player-is-here');
  expect(await tryFor(tab, 99)).toBe('no-such-player');
  expect(await tryFor(seat(game, 1), idOf(game, 0))).toBe('already-playing');
  expect(messageOf(tab, 'rejoinAsked')).toBeUndefined();

  const asker = await ask(game, 0);
  expect(await tryFor(asker.tab, idOf(game, 0))).toBe('already-asked');
  expect(await tryFor(await Tab.enter(game.code, asker.token), idOf(game, 0))).toBe('already-asked');

  const lobby = await createRoom();
  const { playerId } = await joinRoom(lobby, 'Ann');
  expect(await tryFor(await Tab.enter(lobby), playerId)).toBe('not-started');
});

test('at most four requests are open, and answering one makes room', async () => {
  const game = await startGame();
  await lose(game, 0);
  const [first] = [await ask(game, 0), await ask(game, 0), await ask(game, 0), await ask(game, 0)];
  const fifth = await Tab.enter(game.code);
  fifth.send({ type: 'askToRejoin', playerId: idOf(game, 0) });
  expect(await refusal(fifth)).toBe('too-many-rejoins');
  await answer(seat(game, 1), first.id, false);
  await endOf(first.tab);
  await ask(game, 0);
  // None of this keeps out someone who still has the token.
  expect((await Tab.enter(game.code, oldToken(game, 0))).latest.you).toBe(idOf(game, 0));
});

test('agreeing to one request withdraws the others for that player, and no others', async () => {
  const game = await startGame(three);
  await lose(game, 0);
  await lose(game, 1);
  const stranger = await ask(game, 0);
  const real = await ask(game, 0);
  const other = await ask(game, 1);
  real.tab.close(); // nobody is there to be connected as the player
  await answer(seat(game, 2), real.id, true);
  expect(await endOf(stranger.tab)).toBe('returned');
  await expectDead(game.code, stranger.token);
  expect(other.tab.latest.rejoin.mine?.id).toBe(other.id);
  expect(seat(game, 2).latest.rejoin.toAnswer.map((r) => r.id)).toEqual([other.id]);
  expect((await Tab.enter(game.code, real.token)).latest.you).toBe(idOf(game, 0));
});

test('the old token wins while the request is open', async () => {
  const game = await startGame();
  await lose(game, 0);
  const { tab, token, id } = await ask(game, 0);
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 1);
  const back = await Tab.enter(game.code, oldToken(game, 0));
  expect(back.latest.you).toBe(idOf(game, 0));
  expect(await endOf(tab)).toBe('returned');
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 0);
  seat(game, 1).send({ type: 'answerRejoin', requestId: id, approve: true });
  expect(await refusal(seat(game, 1))).toBe('no-rejoin');
  await expectDead(game.code, token);
  expect(tab.latest.you).toBeNull();
});

test.each(['the player', 'the yes'])(
  'when both arrive together, %s first, only one gets in',
  async (first) => {
    const game = await startGame();
    await lose(game, 0);
    const { tab, token, id } = await ask(game, 0);
    await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 1);
    const old = await Tab.open(game.code);
    using _slow = slowHashing();
    const hello = () => old.send({ type: 'hello', token: oldToken(game, 0) });
    const agree = () => seat(game, 1).send({ type: 'answerRejoin', requestId: id, approve: true });
    if (first === 'the player') {
      hello();
      agree();
      expect(await refusal(seat(game, 1))).toBe('no-rejoin');
      expect(await endOf(tab)).toBe('returned');
      expect(old.latest.you).toBe(idOf(game, 0));
      await expectDead(game.code, token);
    } else {
      agree();
      hello();
      expect(await old.next()).toEqual({ type: 'error', error: 'bad-token' });
      await tab.state((s) => s.you !== null);
      await expectDead(game.code, oldToken(game, 0));
    }
  },
);

test('a request outlives eviction and an empty room, and is agreed to while nobody waits', async () => {
  const game = await startGame();
  await play(game, 0, 'draw');
  const hand = seat(game, 0).latest.view?.hand;
  await lose(game, 0);
  const { tab, token, id } = await ask(game, 0);
  for (const t of [tab, seat(game, 1), game.spectator]) t.close();
  await settle();
  await evictDurableObject(stubOf(game.code));

  expect((await Tab.enter(game.code, token)).latest).toMatchObject({ you: null, rejoin: { mine: { id } } });
  const ann = await Tab.enter(game.code, oldToken(game, 1));
  await answer(ann, id, true);
  await ann.state((s) => s.rejoin.toAnswer.length === 0);
  await evictDurableObject(stubOf(game.code));
  expect((await Tab.enter(game.code, token)).latest).toMatchObject({ you: idOf(game, 0), view: { hand } });
  await expectDead(game.code, oldToken(game, 0));
});

test('sockets that waited through an eviction become the player too, in every tab', async () => {
  const game = await startGame();
  await lose(game, 0);
  const { tab, token, id } = await ask(game, 0);
  const second = await Tab.enter(game.code, token);
  await evictDurableObject(stubOf(game.code));
  await answer(seat(game, 1), id, true);
  for (const t of [tab, second]) {
    const state = await t.state((s) => s.you !== null);
    expect(state.view?.hand).toHaveLength(3);
    expect(state.log.from).toBe(0);
  }
});

test('requests expire after a day, and whoever waits is told', async () => {
  const game = await startGame();
  const roomExpiry = (await alarmOf(game.code)) ?? 0;
  await lose(game, 0);
  const { tab, token } = await ask(game, 0);
  const expiry = (await alarmOf(game.code)) ?? 0;
  expect(Math.abs(expiry - Date.now() - 24 * HOUR)).toBeLessThan(HOUR);
  await ask(game, 0);
  expect(await alarmOf(game.code)).toBe(expiry); // a later one doesn't put it off

  await setMeta(game.code, '$.rejoins[0].expiresAt', 1);
  await runDurableObjectAlarm(stubOf(game.code));
  expect(await endOf(tab)).toBe('expired');
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 1);
  await expectDead(game.code, token);
  expect(await alarmOf(game.code)).toBeGreaterThanOrEqual(expiry); // for the second one
  expect(await alarmOf(game.code)).toBeLessThan(expiry + HOUR);

  await setMeta(game.code, '$.rejoins[0].expiresAt', 1);
  await runDurableObjectAlarm(stubOf(game.code));
  expect(await alarmOf(game.code)).toBeGreaterThanOrEqual(roomExpiry);
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 0);
});

test('an expired request cannot be agreed to, even if the clean-up is late', async () => {
  const game = await startGame();
  await lose(game, 0);
  const { tab, id } = await ask(game, 0);
  await until(() => seat(game, 1).latest.rejoin.toAnswer.length === 1);
  await setMeta(game.code, '$.rejoins[0].expiresAt', 1);
  seat(game, 1).send({ type: 'answerRejoin', requestId: id, approve: true });
  expect(await refusal(seat(game, 1))).toBe('no-rejoin');
  expect(await endOf(tab)).toBe('expired');
  expect(seat(game, 1).latest.rejoin.toAnswer).toEqual([]);
  expect((await Tab.enter(game.code, oldToken(game, 0))).latest.you).toBe(idOf(game, 0));
});

test('rejoining is no move: version and undo stay as they were', async () => {
  const game = await startGame();
  await play(game, 0, 'recruit');
  await lose(game, 1);
  const { tab, id } = await ask(game, 1);
  await answer(seat(game, 0), id, true);
  await tab.state((s) => s.you !== null);
  await until(() => seat(game, 0).log.length === 3);
  expect(seat(game, 0).latest).toMatchObject({ version: 1, undo: { mode: 'free', request: null } });
  expect(await query(game.code, 'SELECT version FROM snapshots')).toEqual([{ version: 0 }]);

  seat(game, 0).undo();
  await sync([seat(game, 0), tab, game.spectator], 2);
  for (const t of [seat(game, 0), tab, game.spectator]) {
    expect(t.latest.log).toMatchObject({ from: 3, entries: [{ type: 'undo', toVersion: 0 }] });
    expect(t.log.map((e) => e.type)).toEqual(['start', 'step', 'rejoin', 'undo']);
  }
});

test('when the game is won, open requests end and no new ones are taken', async () => {
  const game = await startGame(three);
  await lose(game, 2);
  await setMeta(game.code, '$.game.state.seats[1].score', 29);
  await setMeta(game.code, '$.game.state.hands[1]', ['ambush-fox-1']);
  const { tab, token } = await ask(game, 2);
  game.all.push(tab);
  await play(game, 0, 'battle:c6:1');
  await play(game, 1, 'ambush:ambush-fox-1');
  await play(game, 0, 'decline');
  expect(tab.latest.status).toBe('finished');
  expect(await endOf(tab)).toBe('game-over');
  await expectDead(game.code, token);
  tab.send({ type: 'askToRejoin', playerId: idOf(game, 2) });
  expect(await refusal(tab)).toBe('game-over');
});

test('a room from another version shows its board, but nobody can rejoin', async () => {
  for (const path of ['$.format', '$.game.state.rulesVersion']) {
    const game = await startGame();
    await lose(game, 0);
    const { token, id } = await ask(game, 0);
    await setMeta(game.code, path, 0);
    await expectDead(game.code, token);
    const tab = await Tab.enter(game.code);
    expect(tab.latest).toMatchObject({ readOnly: true, status: 'playing' });
    tab.send({ type: 'askToRejoin', playerId: idOf(game, 0) });
    expect(await refusal(tab)).toContain('version');
    seat(game, 1).send({ type: 'answerRejoin', requestId: id, approve: true });
    expect(await refusal(seat(game, 1))).toContain('version');
    await runDurableObjectAlarm(stubOf(game.code));
    const [saved] = await query<{ n: number }>(game.code, `SELECT json ->> '${path}' AS n FROM meta`);
    expect(saved?.n).toBe(0); // it wasn't written again, which would make it look current
  }
});

test('a yes counts only while the player is away, whatever the host did before', () => {
  const ok = (o: Outcome) => (o.ok ? o.room : expect.fail(JSON.stringify(o.error)));
  const now = 1000;
  let room: Room = newRoom('BCDFGH');
  for (const name of three) {
    const joined = join(room, name, `hash of ${name}`);
    room = joined.ok ? joined.room : expect.fail();
  }
  const everyone = new Set([1, 2, 3]);
  for (const id of everyone) {
    room = ok(act(room, id, { type: 'chooseFaction', faction: TOY_FACTIONS[id] as string }, everyone, now));
  }
  room = ok(act(room, 1, { type: 'start' }, everyone, now));
  const nobody = { playerId: null, rejoinId: null };
  room = ok(askToRejoin(room, nobody, 2, 'new hash', new Set([1, 3]), now));
  const yes = { type: 'answerRejoin', requestId: 1, approve: true } as const;
  const refused = { ok: false, error: { error: 'refused', detail: 'no-rejoin' } };
  expect(act(room, 1, yes, new Set([1, 2, 3]), now)).toEqual(refused);
  // The seat that is asked for has no vote, even if someone could speak for it.
  expect(act(room, 2, yes, new Set([1, 3]), now)).toEqual(refused);
  const agreed = ok(act(room, 1, yes, new Set([1, 3]), now));
  expect(agreed.players.map((p) => p.tokenHash)).toEqual(['hash of Ann', 'new hash', 'hash of Cat']);
  expect(agreed.session?.state).toBe(room.session?.state);
});
