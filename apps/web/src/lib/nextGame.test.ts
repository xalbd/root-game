import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { newGame, roomFor } from '../test/fixtures.ts';
import { playAgain } from './nextGame.ts';
import { enterRoom, leaveRoom } from './store.ts';

const [OLD, NEW, OTHER] = ['BCDFGH', 'GHJKLM', 'ZZZZZZ'];

/** The end of a game that we played against two bots. */
const played = roomFor(newGame(3), 0);
const over = {
  ...played,
  code: OLD,
  status: 'finished' as const,
  players: played.players.map((p, i) => (i === 0 ? p : { ...p, computer: true as const })),
};
const lobby = {
  ...over,
  code: NEW,
  status: 'lobby' as const,
  view: null,
  boxes: [] as string[] | null,
  players: over.players.slice(0, 1),
};
/** The new room once everything can be used there, as in the game before. */
const open = { ...lobby, boxes: null };
const added = () => FakeSocket.last.sent.map((m) => JSON.parse(m)).filter((m) => m.type === 'addComputer');

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json(url.endsWith('/players') ? { playerId: 1, token: 'new' } : { code: NEW }),
  );
  FakeSocket.all = [];
  enterRoom(OLD);
  FakeSocket.last.accept();
  FakeSocket.last.receive(over);
});
afterEach(() => {
  leaveRoom();
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** Presses "Play again", hears which room it is, and arrives there. */
async function goOnTo(code: string) {
  const going = playAgain();
  await vi.waitFor(() => expect(FakeSocket.last.sent.join()).toContain('nextRoom'));
  FakeSocket.last.receive({ ...over, next: { code, by: 1 } });
  await going;
  enterRoom(code);
  FakeSocket.last.accept();
  FakeSocket.last.receive({ ...lobby, code });
}

test('whoever opens the next room brings the bots, one after another', async () => {
  await goOnTo(NEW);
  const [, first, second] = over.players;
  expect(added()).toEqual([]);
  expect(FakeSocket.last.sent.at(-1)).toBe('{"type":"chooseBoxes","boxes":null}');
  FakeSocket.last.receive(open);
  expect(added()).toEqual([{ type: 'addComputer', faction: first?.faction }]);
  FakeSocket.last.receive({ ...open, players: over.players.slice(0, 2) });
  expect(added()).toHaveLength(2);
  expect(added()[1]).toEqual({ type: 'addComputer', faction: second?.faction });
  FakeSocket.last.receive({ ...open, players: over.players });
  expect(added()).toHaveLength(2);
});

test('they play on the same map again, with the same deck and landmarks', async () => {
  const { map, deckId } = over;
  const landmarks = { count: 1, from: ['tower'] };
  Object.assign(over, { map: 'lake', deckId: 'exiles', landmarks });
  await goOnTo(NEW);
  FakeSocket.last.receive(open);
  Object.assign(over, { map, deckId, landmarks: undefined });
  const last = () => FakeSocket.last.sent.map((m) => JSON.parse(m)).at(-1);
  expect(last()).toEqual({ type: 'chooseMap', map: 'lake' });
  FakeSocket.last.receive({ ...open, map: 'lake' });
  expect(last()).toEqual({ type: 'chooseDeck', deck: 'exiles' });
  FakeSocket.last.receive({ ...open, map: 'lake', deckId: 'exiles' });
  expect(last()).toEqual({ type: 'chooseLandmarks', ...landmarks });
});

test('nobody brings them to the room of somebody else', async () => {
  await goOnTo(OTHER);
  expect(added()).toEqual([]);
});
