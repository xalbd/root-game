import type { Option } from '@root/engine';
import { expect, test } from 'vitest';
import { gain, worthOfEach } from './worth.ts';

const scoring = (points?: number, label = 'Fox clearings') => ({ label, points }) as unknown as Option;

test('choices that score differently say how much', () => {
  expect(worthOfEach([[scoring(2)], [scoring(0)], [scoring()]])).toEqual(['scores 2', 'scores 0', null]);
});

test('nothing where the points are no reason to prefer one', () => {
  expect(worthOfEach([[scoring(1)], [scoring(1)], [scoring()]])).toEqual([null, null, null]);
  expect(worthOfEach([[scoring(1), scoring(2)], [scoring(3)]])).toEqual([null, null]);
});

test('the last step says what is gained, once', () => {
  expect(gain(scoring(1, 'Open'))).toBe('+1 point');
  expect(gain(scoring(2, 'Remove the sword for 2 points'))).toBeNull();
  expect(gain(scoring(0))).toBeNull();
});
