import { type Session, STANDARD, setUp, startSession } from '@root/engine';
import { cleanup, act as commit, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showMapAsText } from '../lib/mapAsText.ts';
import { FakeSocket } from '../test/fakeSocket.ts';
import { roomFor } from '../test/fixtures.ts';
import { Room } from './Room.tsx';

/* What the maps of the expansions add to the table (Law 25). Choosing on them is in reachMaps.test.tsx. */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  showMapAsText(false);
  vi.unstubAllGlobals();
});

const gameOn = (map: string): Session =>
  startSession(setUp(['marquise', 'eyrie'], [1, 2, 3, 4], { ...STANDARD, map }));
function show(map: string) {
  const room = roomFor(gameOn(map), 0);
  render(<Room code={room.code} />);
  commit(() => FakeSocket.last.accept());
  commit(() => FakeSocket.last.receive(room));
}
function whatIsWhere(): string[][] {
  commit(() => screen.getByRole('button', { name: 'As text' }).click());
  const table = screen.getByRole('table', { name: 'What is where' });
  return within(table)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent ?? ''));
}

test('closed paths and the Tower are on the Mountain, drawn and in words', () => {
  show('mountain');
  expect(document.querySelectorAll('[data-closed-path]')).toHaveLength(6);
  expect(document.querySelector('[data-landmark=tower]')).toBeTruthy();
  const [head, ...rows] = whatIsWhere();
  expect(head?.slice(2)).toEqual(['Paths to', 'Closed paths to', 'River to', 'Landmark']);
  expect(rows.filter((row) => row.at(-1) === 'The Tower').map((row) => row[0])).toEqual([
    expect.stringMatching(/ 5 /),
  ]);
  // Each of the six is said at both ends.
  expect(rows.flatMap((row) => row[3]?.match(/\d+/g) ?? [])).toHaveLength(12);
});
test('the Ferry is on the Lake, and moves are over it', () => {
  show('lake');
  expect(document.querySelector('[data-landmark=ferry]')).toBeTruthy();
  const [head, ...rows] = whatIsWhere();
  expect(head?.slice(2)).toEqual(['Paths to', 'Over the lake to', 'Landmark']);
  expect(rows.filter((row) => row.at(-1) === 'The Ferry').map((row) => row[0])).toEqual([
    expect.stringMatching(/ 12 /),
  ]);
});
test('three clearings of the Marsh are under water, and nobody can go there', () => {
  show('marsh');
  expect(document.querySelectorAll('[data-flood]')).toHaveLength(3);
  expect(document.querySelectorAll('[data-closed-path], [data-landmark]')).toHaveLength(0);
  expect(whatIsWhere()).toHaveLength(1 + 12);
});
test('the rules of the map are on the sheet about how to play', () => {
  show('mountain');
  const sheet = document.getElementById('how-to-play');
  expect(sheet?.textContent).toContain('The Mountain map');
  expect(sheet?.textContent).toContain('Six paths are closed.');
});
