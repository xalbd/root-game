import { create } from 'zustand';

/** Whether this player keeps the list of buttons open. Remembered in this browser. */

const KEY = 'root:all-choices';
function saved(): boolean {
  try {
    return localStorage.getItem(KEY) === 'open';
  } catch {
    return false;
  }
}
export const useAllChoices = create<{ open: boolean }>(() => ({ open: saved() }));
export function showAllChoices(open: boolean) {
  useAllChoices.setState({ open });
  try {
    localStorage.setItem(KEY, open ? 'open' : 'closed');
  } catch {
    // Then it is closed again next time.
  }
}
