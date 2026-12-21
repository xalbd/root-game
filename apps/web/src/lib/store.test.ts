import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { newGame, roomFor } from '../test/fixtures.ts';
import { enterRoom, leaveRoom, useRoom } from './store.ts';
import { loadToken, saveToken } from './token.ts';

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
