import { type ClearingId, getMap, type PlayerView } from '@root/engine';
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { CLEARING, LABEL_HEIGHT, layoutFor } from './boardGeometry.ts';
import { ChangeTags } from './LastDeed.tsx';

const map = getMap('autumn');
const layout = layoutFor(map, false);
const view = {
  targetScore: 30,
  pawns: {},
  seats: [{ seat: 0, faction: 'marquise', score: 0, victory: { type: 'points' } }],
  clearings: map.clearings.map(({ id }) => ({ id })),
} as unknown as PlayerView;

test.each([1, 4, 6])('%i changes in a clearing leave the name of the one below in sight', (kinds) => {
  const all = Array.from({ length: kinds }, (_, i) => ({
    seat: 0,
    kind: 'warrior' as const,
    name: `${i}`,
    count: 1,
  }));
  const upper = 'c4' as ClearingId;
  const { container } = render(
    <svg>
      <title>Map</title>
      <ChangeTags changes={new Map([[upper, all]])} view={view} layout={layout} />
    </svg>,
  );
  const tag = container.querySelector('[data-changed]');
  const top = Number(tag?.getAttribute('transform')?.match(/ (-?[\d.]+)\)/)?.[1]) - 14;
  const height = Number(tag?.querySelector('rect')?.getAttribute('height'));
  const name = layout.at('c6').y - (CLEARING.height + LABEL_HEIGHT) / 2;
  expect(top + height).toBeLessThanOrEqual(name + 4);
});
