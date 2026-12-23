const LOOK_EVERY_MS = 2 * 60_000;
/** Just after an update, some places on the network may still have the old page. */
const LOOK_AGAIN_MS = 30_000;

/** Every file the page on the server needs has a name of its own, which changes with what is in it. */
export function isOutdated(html: string, page: Document = document): boolean {
  const files = (d: Document) =>
    [...d.querySelectorAll('script[src], link[href]')].map(
      (e) => e.getAttribute('src') ?? e.getAttribute('href'),
    );
  const theirs = files(new DOMParser().parseFromString(html, 'text/html'));
  const ours = new Set(files(page));
  // Without a script, it is some other page, such as an error of the network.
  return theirs.some((f) => f?.endsWith('.js')) && theirs.some((f) => !ours.has(f));
}

async function serverHasNewer(): Promise<boolean> {
  try {
    const reply = await fetch('/', { cache: 'no-store' });
    return reply.ok && isOutdated(await reply.text());
  } catch {
    return false;
  }
}

/** A reload would lose what they are typing, holding or reading. */
const isBusy = () =>
  document.activeElement instanceof HTMLInputElement ||
  document.querySelector('[data-held], dialog[open]') !== null;

/**
 * Old code may not understand what a newer server says. A connection can outlive an update, so this looks now and then,
 * and whenever somebody comes back to the page. `mayReload` is about what only the caller knows.
 */
export function watchForNewVersion(mayReload: () => boolean, reload = () => location.reload()) {
  const look = async () => {
    if ((await serverHasNewer()) && !isBusy() && mayReload() && !isStopped) reload();
  };
  const onVisible = () => {
    if (!document.hidden) look();
  };
  let isStopped = false;
  let soon: ReturnType<typeof setTimeout> | undefined;
  const regularly = setInterval(look, LOOK_EVERY_MS);
  document.addEventListener('visibilitychange', onVisible);
  return {
    /** An update often drops the connection. */
    onReconnect() {
      clearTimeout(soon);
      soon = setTimeout(look, LOOK_AGAIN_MS);
      return look();
    },
    stop() {
      isStopped = true;
      clearTimeout(soon);
      clearInterval(regularly);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}
