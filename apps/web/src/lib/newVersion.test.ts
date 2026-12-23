import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isOutdated, watchForNewVersion } from './newVersion.ts';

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

const start = (mayReload = () => true) => {
  const reload = vi.fn();
  return { reload, watch: watchForNewVersion(mayReload, reload) };
};

test('reloads for a new version after a lost connection, also when it shows up a little later', async () => {
  const { reload, watch } = start();
  serve(page());
  await watch.onReconnect();
  expect(reload).not.toHaveBeenCalled();
  serve(page('/assets/new.js'));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(reload).toHaveBeenCalledOnce();
  watch.stop();
});

test('finds it while connected too, but not once the room is left', async () => {
  serve(page('/assets/new.js'));
  const { reload, watch } = start();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(reload).toHaveBeenCalledOnce();
  watch.stop();
  await vi.advanceTimersByTimeAsync(600_000);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(reload).toHaveBeenCalledOnce();
});

test('never while somebody is typing, reading or in the middle of a choice', async () => {
  serve(page('/assets/new.js'));
  const choosing = start(() => false);
  await choosing.watch.onReconnect();
  expect(choosing.reload).not.toHaveBeenCalled();
  choosing.watch.stop();
  const { reload, watch } = start();
  const input = document.body.appendChild(document.createElement('input'));
  input.focus();
  await watch.onReconnect();
  input.remove();
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.setAttribute('open', '');
  await watch.onReconnect();
  dialog.remove();
  expect(reload).not.toHaveBeenCalled();
  watch.stop();
});
