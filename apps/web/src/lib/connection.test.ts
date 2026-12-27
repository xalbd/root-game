import { CLOSE_REPLACED } from '@root/protocol';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { type Connection, connect, retryDelay, type Status } from './connection.ts';

const state = { type: 'state' };
const undo = { type: 'undo', expectedVersion: 1, mode: 'free' } as const;
let connection: Connection;
let statuses: Status[];
let received: unknown[];
let pings: number[];
let token: string | null;
const onRefused = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.all = [];
  [statuses, received, pings, token] = [[], [], [], null];
  onRefused.mockClear();
  connection = connect({
    url: 'ws://test/ws',
    token: () => token,
    onMessage: (m) => received.push(m),
    onStatus: (s) => statuses.push(s),
    onPing: (ms) => pings.push(ms),
    onRefused,
    random: () => 1,
  });
});
afterEach(() => {
  connection.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function goLive() {
  FakeSocket.last.accept();
  FakeSocket.last.receive(state);
}

describe('saying hello', () => {
  test('comes first, and without a token when there is none', () => {
    FakeSocket.last.accept();
    expect(FakeSocket.last.sent).toEqual(['{"type":"hello"}']);
  });
  test('carries the token in the message, never in the address', () => {
    token = 'secret';
    connection.restart();
    FakeSocket.last.accept();
    expect(FakeSocket.last.sent).toEqual(['{"type":"hello","token":"secret"}']);
    expect(FakeSocket.all.some((s) => s.url.includes('secret'))).toBe(false);
  });
  test('live only once the state arrives', () => {
    FakeSocket.last.accept();
    expect(statuses.at(-1)).toBe('connecting');
    FakeSocket.last.receive(state);
    expect(statuses.at(-1)).toBe('live');
    expect(received).toEqual([state]);
  });
  test('other messages are passed on without a new attempt', () => {
    goLive();
    const message = { type: 'rejoinAsked', token: 'x' };
    FakeSocket.last.receive(message);
    expect(received.at(-1)).toEqual(message);
    expect(statuses.at(-1)).toBe('live');
  });
  test('an error instead of the state means trying again', () => {
    FakeSocket.last.accept();
    FakeSocket.last.receive({ type: 'error', error: 'refused' });
    expect(statuses.at(-1)).toBe('waiting');
    vi.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
  });
});

describe('reconnecting', () => {
  test('waits longer each time, and starts over once live', () => {
    for (const delay of [500, 1000, 2000]) {
      const before = FakeSocket.all.length;
      FakeSocket.last.drop();
      expect(statuses.at(-1)).toBe('waiting');
      vi.advanceTimersByTime(delay - 1);
      expect(FakeSocket.all).toHaveLength(before);
      vi.advanceTimersByTime(1);
      expect(FakeSocket.all).toHaveLength(before + 1);
    }
    goLive();
    FakeSocket.last.drop();
    vi.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(5);
  });
  test('delays are capped and at least half random', () => {
    expect(retryDelay(50, () => 1)).toBe(30_000);
    expect(retryDelay(50, () => 0)).toBe(15_000);
    expect(retryDelay(0, () => 0)).toBe(250);
  });
  test('happens at once when the browser is back online', () => {
    goLive();
    dispatchEvent(new Event('offline'));
    expect(statuses.at(-1)).toBe('waiting');
    dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(2);
  });
  test('happens at once when the page is looked at again', () => {
    FakeSocket.last.drop();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(500); // the scheduled attempt was replaced, not added to
    expect(FakeSocket.all).toHaveLength(2);
  });
  test('is up to the player when a newer socket took the place', () => {
    goLive();
    FakeSocket.last.drop(CLOSE_REPLACED);
    expect(statuses.at(-1)).toBe('stopped');
    dispatchEvent(new Event('offline'));
    dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(onRefused).not.toHaveBeenCalled();

    connection.restart();
    goLive();
    expect(statuses.at(-1)).toBe('live');
  });
  test('ignores what an old socket still says', () => {
    const old = FakeSocket.last;
    connection.restart();
    goLive();
    old.receive(state);
    old.drop();
    expect(received).toHaveLength(1);
    expect(statuses.at(-1)).toBe('live');
  });
  test('reports a socket that was turned down, but not one that dropped', () => {
    goLive();
    FakeSocket.last.drop();
    expect(onRefused).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    FakeSocket.last.drop();
    expect(onRefused).toHaveBeenCalledOnce();
  });
});

describe('a silent connection', () => {
  test('is checked, and kept when it answers', () => {
    goLive();
    for (let i = 1; i <= 3; i++) {
      vi.advanceTimersByTime(i === 1 ? 1_000 : 10_000);
      expect(FakeSocket.last.pings).toBeGreaterThanOrEqual(i);
      while (pings.length < FakeSocket.last.pings) FakeSocket.last.receive('pong');
    }
    expect(FakeSocket.all).toHaveLength(1);
    expect(received).toEqual([state]);
  });
  test('is replaced when a ping gets no answer', () => {
    goLive();
    vi.advanceTimersByTime(9_000);
    expect(statuses.at(-1)).toBe('waiting');
  });
  test('is not asked any more while it is closing, and replaced if it never finishes', () => {
    goLive();
    FakeSocket.last.readyState = 2;
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.last.pings).toBe(0);
    vi.advanceTimersByTime(8_000);
    expect(statuses.at(-1)).toBe('waiting');
  });
  test('says how long each answer took, also when two are on their way', () => {
    goLive();
    vi.advanceTimersByTime(1_000);
    vi.advanceTimersByTime(30);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(20);
    FakeSocket.last.receive('pong');
    vi.advanceTimersByTime(5);
    FakeSocket.last.receive('pong');
    FakeSocket.last.receive('pong');
    expect(pings).toEqual([50, 25]);
  });
  test('is replaced when a message gets no answer', () => {
    goLive();
    connection.send(undo);
    vi.advanceTimersByTime(1_000);
    // That the server is there doesn't mean it got the message.
    FakeSocket.last.receive('pong');
    vi.advanceTimersByTime(7_000);
    expect(statuses.at(-1)).toBe('waiting');
  });
});

describe('sending', () => {
  test('only works when live, and never queues', () => {
    expect(connection.send(undo)).toBe(false);
    goLive();
    expect(FakeSocket.last.sent).toHaveLength(1);
    expect(connection.send(undo)).toBe(true);
    FakeSocket.last.drop();
    expect(connection.send(undo)).toBe(false);
  });
  test('stop is final', () => {
    goLive();
    connection.stop();
    dispatchEvent(new Event('online'));
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(statuses.at(-1)).toBe('stopped');
  });
});
