import { roomPath } from './router.ts';

/*
 * A player's token is their only credential. It lives in localStorage and after the # of a personal link.
 * It must never reach a request URL, a log or the address bar for longer than it takes to read it.
 */

const key = (code: string) => `root:token:${code}`;
const MAX_LENGTH = 100;

/** Used when the browser blocks storage. The player then stays joined until the tab closes. */
const memory = new Map<string, string>();
/** What a personal link replaced, so that opening a broken one doesn't cost a player their seat. */
const replaced = new Map<string, string>();

export function loadToken(code: string): string | null {
  try {
    return localStorage.getItem(key(code)) ?? memory.get(code) ?? null;
  } catch {
    return memory.get(code) ?? null;
  }
}

export function saveToken(code: string, token: string) {
  memory.set(code, token);
  try {
    localStorage.setItem(key(code), token);
  } catch {
    // Kept in memory.
  }
}

/** The server doesn't know this token. Go back to the one before it, if there was one. */
export function rejectToken(code: string, token: string | null) {
  if (loadToken(code) !== token) return;
  const before = replaced.get(code);
  replaced.delete(code);
  if (before) return saveToken(code, before);
  forgetToken(code, token);
}

/** Does nothing if another tab has stored a newer token in the meantime. */
export function forgetToken(code: string, token: string | null) {
  if (loadToken(code) !== token) return;
  memory.delete(code);
  try {
    localStorage.removeItem(key(code));
  } catch {
    // Nothing was stored.
  }
}

export function tokenInFragment(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  return token && token.length <= MAX_LENGTH ? token : null;
}

export const roomLink = (code: string) => `${location.origin}${roomPath(code)}`;
export const personalLink = (code: string, token: string) =>
  `${roomLink(code)}#t=${encodeURIComponent(token)}`;

/** Opening a personal link: keep the token, then take it out of the address bar and the history entry. */
export function captureToken(code: string): boolean {
  const token = tokenInFragment(location.hash);
  if (!token) return false;
  const before = loadToken(code);
  if (before && before !== token) replaced.set(code, before);
  saveToken(code, token);
  history.replaceState(history.state, '', location.pathname + location.search);
  return true;
}
