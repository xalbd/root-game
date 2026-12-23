import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { realGame, roomFor } from '../../test/fixtures.ts';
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

const eveningWith = (cards: number) => {
  const all = [
    'sappers-bird-1',
    'armorers-bird-1',
    'cobbler-rabbit-1',
    'tax-collector-fox-1',
    'codebreakers-mouse-1',
  ];
  const game = realGame((s) => {
    s.hands[0] = all.slice(0, cards);
  });
  const room = roomFor(game, 0);
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));
  return screen.getAllByRole('group', { name: 'Evening' })[0]?.textContent;
};

test.each([
  [4, 'draw 1, keep 5'],
  [5, 'draw 1, discard 1'],
])('with %i cards in hand, the Evening says: %s', (cards, text) => {
  expect(eveningWith(cards)).toContain(text);
});
