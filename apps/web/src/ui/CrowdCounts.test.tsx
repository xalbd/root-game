import type { ClearingView, PlayerView, Seat } from '@root/engine';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { CrowdCounts } from './Clearing.tsx';

afterEach(cleanup);

/** The numbers in a clearing where the second of four players has a leader. */
function numbers(warriors: Record<Seat, number>): string[] {
  const view = {
    seats: [0, 1, 2, 3].map((seat) => ({
      seat,
      champions: seat === 1 ? [{ name: 'warlord', at: { at: 'clearing', clearing: 'c1' } }] : [],
    })),
    pawns: {},
  } as unknown as PlayerView;
  const clearing = { id: 'c1', warriors } as unknown as ClearingView;
  const { container } = render(
    <svg>
      <title>Clearing</title>
      <CrowdCounts {...{ view, clearing }} />
    </svg>,
  );
  return [...container.querySelectorAll('text')].map((x) => x.textContent ?? '');
}

test('the number on an army counts its leader too', () => {
  expect(numbers({ 1: 6 })).toEqual(['6']);
});

test('one warrior hidden behind a leader has a number, and one that is in sight has none', () => {
  expect(numbers({ 0: 1, 1: 2, 2: 1 })).toEqual(['2']);
  expect(numbers({ 1: 2 })).toEqual([]);
  expect(numbers({ 1: 1 })).toEqual([]);
});
