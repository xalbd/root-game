import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showAllChoices } from '../lib/allChoices.ts';
import { FakeSocket } from '../test/fakeSocket.ts';
import { realGame, roomFor } from '../test/fixtures.ts';
import { Room } from './Room.tsx';

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  FakeSocket.all = [];
  showAllChoices(false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a question about players is answered by a click on their faction board', () => {
  const room = roomFor(realGame(), 0);
  const decision = room.view?.decisions[0];
  if (!decision || !room.view) throw new Error('nothing to decide');
  const others = room.view.seats.map((s) => s.seat).filter((seat) => seat !== 0);
  decision.kind = 'better-burrow-bank';
  decision.unavailable = [];
  // One more than there are here, so that there is something to choose.
  decision.options = [...others, 9].map((target) => ({
    id: `${target}`,
    action: 'use',
    label: 'Extra card for',
    target,
  }));
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));

  const boards = screen.getAllByRole('button', { name: /^Choose / });
  expect(boards).toHaveLength(others.length);
  expect(screen.queryByRole('button', { name: /^Extra card/ })).toBeNull();
  fireEvent.click(boards[0] as HTMLElement);
  // It can't be taken back, so it is asked once more.
  fireEvent.click(screen.getByRole('button', { name: /^Extra card for/ }));
  const sent = FakeSocket.last.sent.map((x) => JSON.parse(x)).at(-1);
  expect(sent.intent).toMatchObject({ decisionId: decision.id, optionId: `${others[0]}` });
});
