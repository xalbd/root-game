import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { realGame, roomFor } from '../test/fixtures.ts';
import { MapItems } from './MapItems.tsx';

afterEach(cleanup);

const layout = { width: 1160, supply: { x: 200, y: 10 } } as Parameters<typeof MapItems>[0]['layout'];

test('the items left to craft are on the map, and one that is gone leaves its place', () => {
  const { view } = roomFor(realGame(), 0);
  if (!view) throw new Error('no view');
  const oneTea = view.itemSupply.toSpliced(
    view.itemSupply.findIndex((x) => x.item === 'tea'),
    1,
  );
  const pictures = () => document.querySelectorAll('image:not(.grayscale, .map-item-large *)').length;
  const { rerender } = render(
    <svg aria-hidden="true">
      <MapItems view={view} layout={layout} />
    </svg>,
  );
  expect(pictures()).toBe(12);
  rerender(
    <svg aria-hidden="true">
      <MapItems view={{ ...view, itemSupply: oneTea }} layout={layout} />
    </svg>,
  );
  expect(pictures()).toBe(11);
  expect(screen.getByRole('img', { hidden: true }).getAttribute('aria-label')).toMatch(/Tea 1/);
  expect(screen.getByText('Tea: 1 left to craft')).toBeTruthy();
});

test('a narrow map has no room for them', () => {
  const { view } = roomFor(realGame(), 0);
  if (!view) throw new Error('no view');
  render(
    <svg aria-hidden="true">
      <MapItems view={view} layout={{ ...layout, width: 700 }} />
    </svg>,
  );
  expect(screen.queryByRole('img', { hidden: true })).toBeNull();
});
