import type { Option } from '@root/engine';
import { expect, test } from 'vitest';
import type { Names } from './names.ts';
import { ruleAfter, ruleChanges } from './ruleChange.ts';

const names = { seat: () => 'Bob', shortClearing: (id: string) => id.toUpperCase() } as unknown as Names;
const move = (max: number, rule: Option['rule']) =>
  ({ id: 'm', action: 'move', label: 'Move', param: { type: 'count', min: 1, max }, rule }) as Option;

test('says who rules after a move of any size', () => {
  const o = move(4, [
    { at: 'c1', from: 2, ruler: null },
    { at: 'c1', from: 3, ruler: 1 },
    { at: 'c2', from: 1, ruler: 0 },
  ]);
  expect(ruleChanges(o, 0, names)).toEqual([
    'With 2, nobody rules C1.',
    'With 3 or more, Bob rules C1.',
    'Then you rule C2.',
  ]);
  expect(ruleAfter(o, 1, 0, names)).toBe('Then you rule C2.');
  expect(ruleAfter(o, 4, 0, names)).toBe('Then Bob rules C1, and you rule C2.');
  expect(ruleChanges(move(3, [{ at: 'c1', from: 3, ruler: null }]), 0, names)).toEqual([
    'With all 3, nobody rules C1.',
  ]);
  expect(ruleAfter(move(2, undefined), 2, 0, names)).toBeNull();
});
