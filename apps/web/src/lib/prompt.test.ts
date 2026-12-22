import type { Decision } from '@root/engine';
import { expect, test } from 'vitest';
import { promptOf } from './prompt.ts';

const asked = (kind: string, ...actions: string[]): Decision => ({
  id: 'd1',
  seat: 0,
  kind,
  lawRef: '8.5',
  prompt: 'Craft or train.',
  options: actions.map((action) => ({ id: action, action, label: 'Go to Evening' })),
  unavailable: [],
});

test('with nothing to do but go on, that is what is asked', () => {
  expect(promptOf(asked('turn.action', 'end'))).toBe('Nothing left to do here. Go to Evening.');
  expect(promptOf(asked('turn.action', 'train', 'end'))).toBe('Craft or train.');
  expect(promptOf(asked('turn.effect', 'decline'))).toBe('Craft or train.');
  expect(promptOf(asked('battle.effect', 'end'))).toBe('Craft or train.');
});
