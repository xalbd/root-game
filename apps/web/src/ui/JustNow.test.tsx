import type { PlayerView } from '@root/engine';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { LogLine } from '../lib/log.ts';
import { JustNow } from './JustNow.tsx';

afterEach(cleanup);

const view = { seats: [{ seat: 0, faction: 'alliance' }] } as unknown as PlayerView;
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
