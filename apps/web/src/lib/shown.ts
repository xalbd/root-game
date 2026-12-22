import type { CardId, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { undoneVersions } from './log.ts';

export interface ShownHand {
  seat: Seat;
  cards: CardId[];
  version: number;
}

/** Hands that others showed to this player after a version of the game. Only the latest of each still tells much. */
export function shownHands(log: PublicLogEntry[], you: Seat | null, after: number): ShownHand[] {
  const undone = undoneVersions(log);
  const latest = new Map<Seat, ShownHand>();
  for (const entry of log) {
    if (entry.type !== 'step' || entry.version <= after || undone.has(entry.version)) continue;
    for (const e of entry.events) {
      if (e.type === 'handShown' && e.to === you && e.cards) {
        latest.set(e.seat, { seat: e.seat, cards: e.cards, version: entry.version });
      }
    }
  }
  return [...latest.values()];
}

const key = (code: string) => `root:shown:${code}`;
/** Up to which version this player has closed them. Kept, so that loading the page again doesn't bring them back. */
export function loadSeen(code: string): number {
  try {
    return Number(localStorage.getItem(key(code)) ?? -1);
  } catch {
    return -1;
  }
}
export function saveSeen(code: string, version: number) {
  try {
    localStorage.setItem(key(code), String(version));
  } catch {
    // Then they come back after loading the page again.
  }
}
