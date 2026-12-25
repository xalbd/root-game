import { expect, test, vi } from 'vitest';
import { onceMoved } from './pointer.ts';

const moveTo = (clientX: number, clientY: number) =>
  document.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY }));

test('an event for what appears under a resting mouse is no move', () => {
  moveTo(100, 200);
  const then = vi.fn();
  onceMoved(then);
  moveTo(100, 200);
  expect(then).not.toHaveBeenCalled();
  moveTo(101, 200);
  moveTo(102, 200);
  expect(then).toHaveBeenCalledOnce();
});
