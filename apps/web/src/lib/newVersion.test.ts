import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isOutdated, reloadIfOutdated } from './newVersion.ts';

const page = (...files: string[]) =>
  `<!doctype html><html><head>${files
    .map((f) => (f.endsWith('.js') ? `<script src="${f}"></script>` : `<link rel="stylesheet" href="${f}">`))
    .join('')}</head><body></body></html>`;
const parsed = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const serve = (html: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(html)),
  );

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('another script or style is another version; files loaded later are not', () => {
  const ours = parsed(page('/assets/a1.js', '/assets/a1.css', '/assets/lazy.css'));
  expect(isOutdated(page('/assets/a1.js', '/assets/a1.css'), ours)).toBe(false);
  expect(isOutdated(page('/assets/a2.js', '/assets/a1.css'), ours)).toBe(true);
  expect(isOutdated(page('/assets/a1.js', '/assets/a2.css'), ours)).toBe(true);
  expect(isOutdated('<p>Bad gateway</p>', ours)).toBe(false);
});

test('reloads for a new version, also when it shows up a little later', async () => {
  const reload = vi.fn();
  serve(page());
  await reloadIfOutdated(reload);
  expect(reload).not.toHaveBeenCalled();
  serve(page('/assets/new.js'));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(reload).toHaveBeenCalledOnce();
});

test('never while somebody is typing', async () => {
  const input = document.body.appendChild(document.createElement('input'));
  input.focus();
  const reload = vi.fn();
  serve(page('/assets/new.js'));
  await reloadIfOutdated(reload);
  expect(reload).not.toHaveBeenCalled();
  input.remove();
});
