import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useRoom } from '../lib/store.ts';
import { ConnectionStatus } from './Status.tsx';

afterEach(() => {
  cleanup();
  useRoom.setState({ status: 'connecting', ping: null });
});

test('the ping stands beside the status, not in it, or a screen reader would read out every change', () => {
  render(<ConnectionStatus />);
  act(() => useRoom.setState({ status: 'live' }));
  expect(screen.queryByTitle(/^Ping/)).toBeNull();
  act(() => useRoom.setState({ ping: 42 }));
  expect(screen.getByTitle(/^Ping/).textContent).toBe('42 ms');
  expect(screen.getByRole('status').textContent).toBe('Connected');
  act(() => useRoom.setState({ ping: 1234 }));
  expect(screen.getByTitle(/^Ping/).textContent).toBe('1.2 s');
  act(() => useRoom.setState({ status: 'waiting' }));
  expect(screen.queryByTitle(/^Ping/)).toBeNull();
});
