import type { Option } from '@root/engine';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showAllChoices } from '../lib/allChoices.ts';
import { gesture } from '../lib/store.ts';
import { FakeSocket } from '../test/fakeSocket.ts';
import { allianceGame, realGame, roomFor } from '../test/fixtures.ts';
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

/** Asks Ana something, after a click on the board of the first of the others. */
function askAna(options: (others: number[]) => Option[]) {
  const room = roomFor(realGame(), 0);
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));
  const board = document.querySelector('[data-expandable]') as HTMLElement;
  fireEvent.click(board);
  expect(board.dataset.expanded).toBe('true');

  const next = structuredClone(room);
  const [decision] = next.view?.decisions ?? [];
  if (!decision || !next.view) throw new Error('nothing to decide');
  Object.assign(decision, { id: 'next', kind: 'next', unavailable: [] });
  decision.options = options(next.view.seats.map((s) => s.seat).filter((seat) => seat !== 0));
  next.version += 1;
  act(() => FakeSocket.last.receive(next));
}

test('whose hand a card goes to is a question about players too, and closes an expanded board', () => {
  askAna((others) =>
    [...others, 9].map((target) => ({
      id: `aid:${target}`,
      action: 'aid',
      label: 'Give Ambush! to',
      to: { at: 'hand', seat: target },
      target,
    })),
  );
  expect(screen.getAllByRole('button', { name: /^Choose / }).length).toBeGreaterThan(0);
  expect(document.querySelector('[data-expanded], [data-expandable]')).toBeNull();
});

test('while an item can be taken from a board, no board is expanded or folded', () => {
  askAna(() => [
    {
      id: 'take',
      action: 'takeItem',
      label: 'Take a boot',
      subject: { type: 'item', id: 'boot-1', item: 'boot' },
    },
    { id: 'none', action: 'decline', label: 'Take nothing' },
  ]);
  expect(document.querySelector('[data-expanded], [data-expandable], [data-folded]')).toBeNull();
  // The name still leads to the whole board.
  fireEvent.click(document.querySelector('.seat-card h3 button') as HTMLElement);
  expect(screen.getByRole('region', { name: 'Ben' })).toBeTruthy();
});

test('only points that a player gained are shown as a change, not the difference to the board shown before', () => {
  const room = roomFor(allianceGame([]), 0);
  if (!room.view) throw new Error('no game');
  const [, ben, cat] = room.view.seats;
  if (!ben || !cat) throw new Error('too few players');
  [ben.score, cat.score] = [3, 9];
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  act(() => FakeSocket.last.receive(room));
  const changes = () => document.querySelectorAll('.score-gain').length;
  const open = (nth: number) => {
    fireEvent.click(screen.getAllByRole('button', { name: /read more$/ })[nth] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Show the whole board' }));
  };

  open(0);
  open(1);
  expect(document.querySelectorAll('.their-board')).toHaveLength(1);
  expect(changes()).toBe(0);
  const later = structuredClone(room);
  const scorer = later.view?.seats[2];
  if (scorer) scorer.score = 11;
  later.version++;
  act(() => FakeSocket.last.receive(later));
  // On the small board and on the one that lies open.
  expect(changes()).toBe(2);
});

test('a crafted card that can be discarded is chosen where it lies, and says whose it is in the list', () => {
  const room = roomFor(realGame(), 0);
  const decision = room.view?.decisions[0];
  const other = room.view?.seats.find((s) => s.seat !== 0);
  if (!decision || !other) throw new Error('nothing to decide');
  other.play = ['tax-collector-fox-1', 'cobbler-rabbit-1'];
  decision.unavailable = [];
  decision.options = other.play.map((card) => ({
    id: card,
    action: 'use:saboteurs-bird-1',
    label: 'Discard it',
    subject: { type: 'card', card },
    from: { at: 'play', seat: other.seat },
    to: { at: 'discard' },
    target: other.seat,
  }));
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));

  act(() => gesture({ type: 'pick', picks: { action: 'use:saboteurs-bird-1' } }));
  screen.getByRole('button', { name: /'s Cobbler \(Rabbit\)$/ });
  fireEvent.click(screen.getByRole('button', { name: /^Cobbler ?\(Rabbit\), choose it/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Discard it/ }));
  const sent = FakeSocket.last.sent.map((x) => JSON.parse(x)).at(-1);
  expect(sent.intent).toMatchObject({ optionId: 'cobbler-rabbit-1' });
});
