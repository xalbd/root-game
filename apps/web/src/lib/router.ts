import { roomCode } from '@root/protocol';
import { useSyncExternalStore } from 'react';

export type Route = { page: 'home' } | { page: 'room'; code: string } | { page: 'missing' };

export function parsePath(path: string): Route {
  if (path === '/') return { page: 'home' };
  const [, prefix, code, ...rest] = path.split('/');
  const parsed = roomCode.safeParse(code);
  if (prefix === 'r' && parsed.success && rest.every((x) => x === '')) {
    return { page: 'room', code: parsed.data };
  }
  return { page: 'missing' };
}

/** Accepts what people actually paste: a code in any case, with spaces, or a whole room link. */
export function readCode(input: string): string | null {
  const text = input.trim();
  const fromLink = /\/r\/([a-z]+)/i.exec(text)?.[1];
  const parsed = roomCode.safeParse(fromLink ?? text.replace(/[\s-]/g, ''));
  return parsed.success ? parsed.data : null;
}

export const roomPath = (code: string) => `/r/${code}`;

function subscribe(changed: () => void) {
  addEventListener('popstate', changed);
  return () => removeEventListener('popstate', changed);
}

export function useRoute(): Route {
  return parsePath(useSyncExternalStore(subscribe, () => location.pathname));
}

export function navigate(path: string) {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
}
