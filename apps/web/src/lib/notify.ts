import { useSyncExternalStore } from 'react';

/*
 * A message from the browser when it is this player's turn to decide and the game is out of sight. It says no more than
 * the title of the tab, because others may see the screen.
 */

const KEY = 'root:notify';
export type Notify = 'on' | 'off' | 'blocked' | 'unsupported';

const listeners = new Set<() => void>();
const changed = () => {
  for (const tell of listeners) tell();
};

function current(): Notify {
  if (!('Notification' in globalThis)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  try {
    return Notification.permission === 'granted' && localStorage.getItem(KEY) === 'on' ? 'on' : 'off';
  } catch {
    return 'off';
  }
}
export const useNotify = () =>
  useSyncExternalStore((tell) => {
    listeners.add(tell);
    return () => listeners.delete(tell);
  }, current);

export async function setNotify(on: boolean) {
  if (on && Notification.permission === 'default') await Notification.requestPermission();
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Then it stays off.
  }
  changed();
}

let shown: Notification | null = null;
export function tellTurn(title: string) {
  if (current() !== 'on' || !document.hidden) return;
  try {
    shown?.close();
    shown = new Notification(title, { body: 'Root', tag: 'root-turn', icon: '/icon.svg' });
    shown.onclick = () => {
      focus();
      shown?.close();
    };
  } catch {
    // Chrome on Android only lets a service worker do this.
  }
}
export function clearTurn() {
  shown?.close();
  shown = null;
}
