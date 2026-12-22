import { render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ScrollList } from './ScrollList.tsx';

afterEach(() => vi.restoreAllMocks());

test('the keyboard can reach a list only when there is something to scroll', () => {
  const { rerender } = render(<ScrollList>one</ScrollList>);
  expect(screen.getByRole('list').getAttribute('tabindex')).toBeNull();
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(50);
  rerender(<ScrollList>one, two, three</ScrollList>);
  expect(screen.getByRole('list').getAttribute('tabindex')).toBe('0');
});
