import { roomPath } from './router.ts';

/*
 * A player's token is their only credential. It lives in localStorage and after the # of a personal link.
 * It must never reach a request URL, a log or the address bar for longer than it takes to read it.
 *
 * Someone who asks to rejoin gets a pending token, kept apart until another player confirms who they are.
 */

const tokenKey = (code: string) => `root:token:${code}`;
const pendingKey = (code: string) => `root:pending:${code}`;
const MAX_LENGTH = 100;

/** Used when the browser blocks storage. The player then stays joined until the tab closes. */
const memory = new Map<string, string>();
/** What a personal link replaced, so that opening a broken one doesn't cost a player their seat. */
const replaced = new Map<string, string>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, token: string) {
  memory.set(key, token);
  try {
    localStorage.setItem(key, token);
  } catch {
    // Kept in memory.
  }
}

/** Does nothing if another tab has stored a newer token in the meantime. */
function erase(key: string, token: string | null) {
  if (read(key) !== token) return;
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}

export const loadToken = (code: string) => read(tokenKey(code));
export const saveToken = (code: string, token: string) => write(tokenKey(code), token);
export const forgetToken = (code: string, token: string | null) => erase(tokenKey(code), token);

export const loadPending = (code: string) => read(pendingKey(code));
export const savePending = (code: string, token: string) => write(pendingKey(code), token);
export const forgetPending = (code: string, token: string | null) => erase(pendingKey(code), token);

/** Another player agreed, so this token is now the player's. A token that is already here may be valid: keep it. */
export function promotePending(code: string, token: string) {
  if (!loadToken(code)) saveToken(code, token);
  if (loadToken(code) === token) forgetPending(code, token);
}

/** The server doesn't know this token. Go back to the one before it, if there was one. */
export function rejectToken(code: string, token: string | null) {
  if (loadToken(code) !== token) return;
  const before = replaced.get(code);
  replaced.delete(code);
  if (before) return saveToken(code, before);
  forgetToken(code, token);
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
