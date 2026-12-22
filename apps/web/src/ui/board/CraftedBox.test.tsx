import { act, cleanup, render, screen, within } from '@testing-library/react';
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

test('a crafted card that can be used now comes before what may be out of sight', () => {
  const game = realGame((s) => {
    const [seat] = s.seats;
    if (seat) seat.play = ['armorers-bird-1', 'tax-collector-fox-1'];
  });
  const room = roomFor(game, 0);
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));
  const [box] = screen.getAllByRole('group', { name: 'Crafted' });
  const cards = within(box as HTMLElement).getAllByRole('button');
  expect(cards.map((b) => b.textContent)).toEqual([
    expect.stringMatching(/^Tax Collector.*use it$/),
    expect.stringMatching(/^Armorers.*read the card$/),
  ]);
});
