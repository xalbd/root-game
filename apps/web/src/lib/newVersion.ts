/** A new version drops every connection as it goes live, but some places on the network may still have the old page. */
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

const isTyping = () => document.activeElement instanceof HTMLInputElement;
let again: ReturnType<typeof setTimeout> | undefined;

/** After the connection was lost: old code may not understand what a newer server says. */
export async function reloadIfOutdated(reload = () => location.reload()): Promise<void> {
  clearTimeout(again);
  const look = async () => {
    const found = (await serverHasNewer()) && !isTyping();
    if (found) reload();
    return found;
  };
  if (!(await look())) again = setTimeout(look, LOOK_AGAIN_MS);
}
