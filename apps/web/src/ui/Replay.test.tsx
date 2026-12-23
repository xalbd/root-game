import type { Session } from '@root/engine';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { newGame, act as play, roomFor } from '../test/fixtures.ts';
import { Room } from './Room.tsx';

/* Looking back, with the test as the server. */

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const start = newGame(2);
const games = [start];
for (const option of ['draw', 'recruit', 'end']) games.push(play(games.at(-1) as Session, option));
const now = games.at(-1) as Session;

const serve = (message: unknown) => act(() => FakeSocket.last.receive(message));
const asked = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).filter((m) => m.type === 'lookBack');
const answer = () => {
  const { version } = asked().at(-1);
  serve({ type: 'past', version, view: { ...roomFor(games[version] as Session, 1).view, decisions: [] } });
};
/** In the list of buttons, not on the player's board, which has some of the same. */
const button = (name: string | RegExp) =>
  screen
    .getAllByRole<HTMLButtonElement>('button', { name })
    .find((b) => !b.closest('[data-board]')) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));
const shows = () => document.querySelector('[data-version]')?.getAttribute('data-version');
const bar = () => screen.queryByRole('region', { name: 'Looking back' });

function open() {
  render(<Room code="BCDFGH" />);
  act(() => FakeSocket.last.accept());
  serve(roomFor(now, 1));
}

test('a step back shows the table as it was, and nothing can be chosen there', () => {
  open();
  expect(screen.getByRole('heading', { name: 'Your turn' })).toBeDefined();
  click('Look back');
  expect(asked()).toEqual([{ type: 'lookBack', version: 2 }]);
  answer();
  expect(bar()?.textContent).toContain('Turn 1, Ana');
  expect(bar()?.textContent).toContain('Now: Your turn');
  expect(screen.queryByRole('button', { name: /^End turn/ })).toBeNull();
  expect(document.title).toContain('Your turn');

  click('Back to now');
  expect(bar()).toBeNull();
  expect(button(/^End turn/).disabled).toBe(false);
});

test('one can look back again after going back to now', () => {
  open();
  for (let i = 0; i < 2; i++) {
    click('Look back');
    answer();
    expect(bar()).not.toBeNull();
    click('Back to now');
    expect(bar()).toBeNull();
  }
});

test('the arrow keys go step by step, except on the slider', () => {
  open();
  click('Look back');
  answer();
  fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
  expect(asked().at(-1)).toEqual({ type: 'lookBack', version: 1 });
  answer();
  const count = asked().length;
  fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' });
  expect(asked()).toHaveLength(count);
  fireEvent.keyDown(document.body, { key: 'ArrowRight' });
  expect(asked().at(-1)).toEqual({ type: 'lookBack', version: 2 });
  answer();
  fireEvent.keyDown(document.body, { key: 'ArrowRight' });
  expect(bar()).toBeNull();
});

test('while an answer is on its way, only the last position asked for counts', () => {
  open();
  click('Look back');
  answer();
  const slider = screen.getByRole('slider', { name: 'Position in the game' });
  fireEvent.change(slider, { target: { value: '1' } });
  fireEvent.change(slider, { target: { value: '0' } });
  expect(asked().map((m) => m.version)).toEqual([2, 1]);
  answer();
  expect(asked().map((m) => m.version)).toEqual([2, 1, 0]);
});

test('playing goes on by itself until now', () => {
  open();
  click('Look back');
  answer();
  click('One step back');
  answer();
  click('Play');
  act(() => vi.advanceTimersByTime(1200));
  expect(asked().map((m) => m.version)).toEqual([2, 1, 2]);
  answer();
  act(() => vi.advanceTimersByTime(1200));
  expect(bar()).toBeNull();
  expect(shows()).toBe('3');
});

test('an answer that comes after going back to now changes nothing', () => {
  open();
  click('Look back');
  fireEvent.keyDown(document.body, { key: 'Escape' });
  answer();
  expect(bar()).toBeNull();
  expect(button(/^End turn/).disabled).toBe(false);
});

test('a move by someone else is told without taking anyone back to now', () => {
  open();
  click('Look back');
  answer();
  serve(roomFor(play(now, 'end'), 1));
  expect(bar()?.textContent).toContain("Now: Ana's turn");
});
