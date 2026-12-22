import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { newGame, roomFor } from '../test/fixtures.ts';
import { askToRejoin, enterRoom, leaveRoom, useRoom } from './store.ts';
import { forgetPending, forgetToken, loadPending, loadToken, savePending, saveToken } from './token.ts';

const CODE = 'BCDFGH';
const player = roomFor(newGame(2), 0);
const outsider = { ...player, you: null };
/** What another tab of the same browser does. */
const storeElsewhere = (token: string) => localStorage.setItem(`root:token:${CODE}`, token);
const hello = () => JSON.parse(FakeSocket.last.sent[0] ?? '');

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.spyOn(Math, 'random').mockReturnValue(1); // the longest delays
  FakeSocket.all = [];
  saveToken(CODE, 'first');
  enterRoom(CODE);
  FakeSocket.last.accept();
});
afterEach(() => {
  leaveRoom();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('losing your place', () => {
  test('forgets the token that no longer works', () => {
    FakeSocket.last.receive(player);
    FakeSocket.last.receive(outsider);
    expect(loadToken(CODE)).toBeNull();
    expect(useRoom.getState().notice).toContain('no longer in this game');
  });
  test('uses a newer token from another tab instead of erasing it', () => {
    FakeSocket.last.receive(player);
    storeElsewhere('second');
    FakeSocket.last.receive(outsider);
    expect(loadToken(CODE)).toBe('second');
    FakeSocket.last.accept();
    expect(hello()).toEqual({ type: 'hello', token: 'second' });
  });
  test('the same goes for a token the server does not know', () => {
    storeElsewhere('second');
    FakeSocket.last.receive({ type: 'error', error: 'bad-token' });
    expect(loadToken(CODE)).toBe('second');
    FakeSocket.last.accept();
    expect(hello().token).toBe('second');
    FakeSocket.last.receive({ type: 'error', error: 'bad-token' });
    expect(loadToken(CODE)).toBeNull();
  });
});

describe('asking to rejoin', () => {
  const asking = { ...outsider, rejoin: { mine: { id: 1, playerId: 1 }, toAnswer: [] } };
  const receive = (m: unknown) => FakeSocket.last.receive(m);
  const tokens = () => [loadToken(CODE), loadPending(CODE)];
  /** Everything ever sent, by any socket. */
  const sent = () => FakeSocket.all.flatMap((s) => s.sent.map((text) => JSON.parse(text)));

  beforeEach(() => {
    forgetToken(CODE, loadToken(CODE));
    forgetPending(CODE, loadPending(CODE));
    enterRoom(CODE);
    FakeSocket.last.accept();
    receive(outsider);
  });
  const ask = () => {
    askToRejoin(1);
    receive({ type: 'rejoinAsked', token: 'pending' });
    receive(asking);
  };

  test('keeps the new token apart until somebody agrees, and then uses it', () => {
    ask();
    expect(sent().at(-1)).toEqual({ type: 'askToRejoin', playerId: 1 });
    expect(tokens()).toEqual([null, 'pending']);
    expect(useRoom.getState().busy).toBe(false);
    const sockets = FakeSocket.all.length;
    receive(player);
    expect(tokens()).toEqual(['pending', null]);
    expect(FakeSocket.all).toHaveLength(sockets); // without starting again
  });
  test('goes on after a reload, also when it was agreed to in the meantime', () => {
    ask();
    enterRoom(CODE);
    FakeSocket.last.accept();
    expect(hello()).toEqual({ type: 'hello', token: 'pending' });
    receive(asking);
    expect(tokens()).toEqual([null, 'pending']);
    enterRoom(CODE);
    FakeSocket.last.accept();
    receive(player);
    expect(tokens()).toEqual(['pending', null]);
  });
  test.each([
    ['declined', "Another player answered that you aren't Ana"],
    ['returned', 'Ana is back in the game'],
    ['expired', 'within 24 hours'],
    ['cancelled', 'You cancelled your request to rejoin as Ana'],
    ['game-over', 'The game is over'],
  ])('%s: the token is cleared and the reason is shown', (why, text) => {
    ask();
    receive(outsider);
    receive({ type: 'rejoinEnded', playerId: 1, why });
    expect(tokens()).toEqual([null, null]);
    expect(useRoom.getState().notice).toContain(text);
  });
  test('a request that ended while you were away is explained, and no link is blamed', () => {
    ask();
    enterRoom(CODE);
    FakeSocket.last.accept();
    receive({ type: 'error', error: 'bad-token' });
    expect(tokens()).toEqual([null, null]);
    expect(useRoom.getState().notice).toContain('Your request to rejoin is no longer open');
    FakeSocket.last.accept();
    expect(hello()).toEqual({ type: 'hello' });
  });
  test('a token that works comes before a pending one, and is not replaced by it', () => {
    ask();
    storeElsewhere('mine');
    receive(player);
    expect(tokens()).toEqual(['mine', 'pending']);
    enterRoom(CODE);
    FakeSocket.last.accept();
    expect(hello().token).toBe('mine');
    receive({ type: 'error', error: 'bad-token' });
    FakeSocket.last.accept();
    expect(hello().token).toBe('pending');
  });
  test('a second tab shows the request that is already open', () => {
    savePending(CODE, 'pending');
    askToRejoin(2);
    FakeSocket.last.accept();
    expect(hello().token).toBe('pending');
    expect(sent().some((m) => m.type === 'askToRejoin')).toBe(false);
  });
});

test('a connection refused for too many requests is tried again, less and less often', async () => {
  const fetch = vi.fn(async () => Response.json({ error: 'too-many-requests' }, { status: 429 }));
  vi.stubGlobal('fetch', fetch);
  for (const delay of [500, 1000, 2000]) {
    const { length } = FakeSocket.all;
    FakeSocket.last.drop(); // turned down before it opened
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(FakeSocket.all).toHaveLength(length);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.all).toHaveLength(length + 1);
  }
  expect(fetch).toHaveBeenCalled();
  expect(useRoom.getState()).toMatchObject({ missing: false, status: 'connecting' });
});
