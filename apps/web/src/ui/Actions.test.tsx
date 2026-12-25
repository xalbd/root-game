import type { Option } from '@root/engine';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Names } from '../lib/names.ts';
import { Others } from './Actions.tsx';

test('the suits of Advocates say what each scores', () => {
  const options = [
    { id: 'fox', action: 'advocate-fox', label: 'Fox clearings', points: 2 },
    { id: 'mouse', action: 'advocate-mouse', label: 'Mouse clearings', points: 0 },
  ] as Option[];
  render(<Others options={options} names={{} as Names} onGesture={() => {}} />);
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Fox clearings scores 2',
    'Mouse clearings scores 0',
  ]);
});
