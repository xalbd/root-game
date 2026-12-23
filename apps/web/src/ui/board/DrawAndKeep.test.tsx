import type { GameState } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { realGame, roomFor, vagabondGame } from '../../test/fixtures.ts';
import { Room } from '../Room.tsx';

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CARDS = [
  'sappers-bird-1',
  'armorers-bird-1',
  'cobbler-rabbit-1',
  'tax-collector-fox-1',
  'codebreakers-mouse-1',
];
const holding = (cards: number) => (s: GameState) => {
  s.hands[0] = CARDS.slice(0, cards);
};

const eveningIn = (room: RoomState) => {
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));
  const watch = screen.queryByRole('button', { name: 'Just watch' });
  if (watch) fireEvent.click(watch);
  return screen.getAllByRole('group', { name: 'Evening' })[0]?.textContent;
};

test.each([
  [4, 'draw 1, keep 5'],
  [5, 'draw 1, discard 1'],
])('with %i cards in hand, the Evening says: %s', (cards, text) => {
  expect(eveningIn(roomFor(realGame(holding(cards)), 0))).toContain(text);
});

test.each([
  ['hand.discard', realGame(holding(5))],
  ['vagabond.capacity', vagabondGame('thief', holding(5))],
])('at %s the cards are drawn already, also for whoever watches', (kind, game) => {
  const room = roomFor(game, null);
  expect(eveningIn(room)).toContain('discard 1');
  cleanup();
  if (room.view) room.view.waitingOn = [{ seat: 0, kind, lawRef: '' }];
  expect(eveningIn(room)).toContain('keep 5');
});
