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

const says = (d: Decision) =>
  promptOf(d, { clearing: (id) => id, seat: (seat) => ['Ann', 'Bob'][seat] ?? '' });

test('with nothing to do but go on, that is what is asked', () => {
  expect(says(asked('turn.action', 'end'))).toBe('Nothing left to do here. Go to Evening.');
  expect(says(asked('turn.action', 'train', 'end'))).toBe('Craft or train.');
  expect(says(asked('turn.effect', 'decline'))).toBe('Craft or train.');
  expect(says(asked('battle.effect', 'end'))).toBe('Craft or train.');
});

test('players in the question have their names', () => {
  const d = { ...asked('vagabond.instigate', 'instigate'), prompt: 'Whom does {player 1} attack?' };
  expect(says(d)).toBe('Whom does Bob attack?');
});
