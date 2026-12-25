import { MINISTER_IDS } from '@root/engine';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Swayed } from './Swayed.tsx';

afterEach(cleanup);
const list = (n: number) => MINISTER_IDS.slice(0, n).map((id, i) => ({ id, title: id, isDone: i === 0 }));

test('names every minister, however many there are, and says who has acted', () => {
  render(<Swayed ministers={list(9)} />);
  const items = screen.getAllByRole('listitem').map((li) => li.textContent);
  expect(items).toHaveLength(9);
  expect(items[0]).toBe('Foremole, has acted');
  expect(items).toContain('Duchess');
});
