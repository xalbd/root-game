import type { PlayerView } from '@root/engine';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { LogLine } from '../lib/log.ts';
import { JustNow } from './JustNow.tsx';

afterEach(cleanup);

const view = { you: 2, seats: [{ seat: 0, faction: 'alliance' }] } as unknown as PlayerView;
const shown = (...lines: Omit<LogLine, 'undone'>[]) => {
  const group = { key: 1, version: 1, seat: 0, kind: 'action' as const };
  render(<JustNow group={{ ...group, lines: lines.map((l) => ({ ...l, undone: false })) }} view={view} />);
  return [...document.querySelectorAll('p')].map((p) => p.textContent);
};

test('what an action did comes before what it cost, and points are in the heading', () => {
  const lines = shown(
    { text: 'Dot started a revolt in Fox 1!' },
    { text: 'Dot discarded two cards.', isAside: true },
    { text: 'Dot removed 3 of Ann.' },
    { text: 'Dot scored 2 points for removing buildings and tokens.', points: 2 },
    { text: 'Dot placed the fox base in Fox 1.' },
  );
  expect(lines).toEqual([
    'Dot started a revolt in Fox 1!',
    'Dot removed 3 of Ann.',
    'Dot placed the fox base in Fox 1.',
  ]);
  expect(document.querySelector('h3')?.textContent).toBe('Just now+2 points');
});

test('what it did to you comes before the rest, and stands out', () => {
  const lines = shown(
    { text: 'Dot started a revolt in Fox 1!' },
    { text: 'Ann lost 1 warrior in Fox 1.', touched: [1] },
    { text: 'Dot placed the fox base in Fox 1.' },
    { text: 'Cat lost 2 warriors in Fox 1.', touched: [2] },
  );
  expect(lines[1]).toBe('Cat lost 2 warriors in Fox 1.');
  expect([...document.querySelectorAll('[data-to-you]')].map((p) => p.textContent)).toEqual([lines[1]]);
});

test('a hand you are shown is not listed, as it lies below', () => {
  const [line] = shown({ text: 'Dot showed you their hand: Tax Collector (Fox) and Sword (Mouse).' });
  expect(line).toBe('Dot showed you their hand.');
  expect(document.querySelector('img')).toBeNull();
});

test('an action that somebody answered still says how it began', () => {
  const group = {
    key: 1,
    version: 1,
    seat: 0,
    kind: 'action' as const,
    began: 'Dot started a revolt in Fox 1!',
    lines: [
      { text: 'Dot placed the fox base in Fox 1.', undone: false },
      { text: 'Dot gained 1 officer.', undone: false },
    ],
  };
  render(<JustNow group={group} view={view} />);
  expect([...document.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
    group.began,
    ...group.lines.map((l) => l.text),
  ]);
});

test('where there is room for one sentence, it is what happened and not only why', () => {
  const main = () => document.querySelector('[data-main]')?.textContent;
  shown({ text: 'Decree, Move: Loyal Vizier.' }, { text: 'Bob moved 3 warriors from Fox 8 to Mouse 7.' });
  expect(main()).toBe('Bob moved 3 warriors from Fox 8 to Mouse 7.');
  cleanup();
  shown({ text: 'Ann crafted Armorers (Bird).' }, { text: 'Ann drew 1 card.' });
  expect(main()).toBe('Ann crafted Armorers (Bird).');
  cleanup();
  shown({ text: 'Extra action: Ann discarded Ambush! (Bird).' });
  expect(main()).toBe('Extra action: Ann discarded Ambush! (Bird).');
});
