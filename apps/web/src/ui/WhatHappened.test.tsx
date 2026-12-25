import type { PlayerView } from '@root/engine';
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { LogGroup } from '../lib/log.ts';
import { WhatHappened } from './WhatHappened.tsx';

test('looking back shows clearings by icon and number, as the log does', () => {
  const lines = ['Ann attacked Bob in Mouse 11.', 'Bob lost 1 warrior.', 'Bob lost 1 warrior.'];
  const group = {
    key: 1,
    version: 1,
    kind: 'step',
    seat: 0,
    lines: lines.map((text) => ({ text, undone: false })),
  } as unknown as LogGroup;
  const view = { you: 1, seats: [{ seat: 0, faction: 'marquise' }] } as unknown as PlayerView;
  const { container } = render(<WhatHappened group={group} view={view} />);
  const first = container.querySelector('p');
  expect(first?.querySelector('svg')).not.toBeNull();
  expect(container.querySelectorAll('p')).toHaveLength(lines.length + 1);
});
