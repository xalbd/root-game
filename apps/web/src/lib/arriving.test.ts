import { expect, test } from 'vitest';
import { setOut, useArriving } from './arriving.ts';

test('several groups on their way to one clearing arrive one after another, each only once', () => {
  const first = setOut(0, 'c1', 2);
  const second = setOut(0, 'c1', 1);
  setOut(1, 'c1', 1)();
  expect(useArriving.getState()).toEqual({ '0 c1': 3, '1 c1': 0 });
  first();
  first();
  expect(useArriving.getState()['0 c1']).toBe(1);
  second();
  expect(useArriving.getState()['0 c1']).toBe(0);
});
