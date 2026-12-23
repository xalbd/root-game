/** Whether somebody only watches this room. For this tab, so that a reload shows them the game again. */

const KEY = 'root:watching';

export function isWatching(code: string): boolean {
  try {
    return sessionStorage.getItem(KEY) === code;
  } catch {
    return false;
  }
}

export function rememberWatching(code: string | null, watching: boolean) {
  try {
    if (watching && code) sessionStorage.setItem(KEY, code);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Then they are asked again after a reload.
  }
}
