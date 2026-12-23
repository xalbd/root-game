import type { CardId, Seat, Zone } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { undoneVersions } from './log.ts';

export interface ShownHand {
  seat: Seat;
  cards: CardId[];
  /** Those of them that you have seen leave this hand since. */
  gone: CardId[];
  version: number;
}

/**
 * Hands that others showed to this player after a version of the game. Only the latest of each still tells much, and
 * once this player has had a whole turn to use it, it is left to the log.
 */
export function shownHands(log: PublicLogEntry[], you: Seat | null, after: number): ShownHand[] {
  const undone = undoneVersions(log);
  const latest = new Map<Seat, ShownHand>();
  let turnSince: number | null = null;
  for (const entry of log) {
    if (entry.type !== 'step' || entry.version <= after || undone.has(entry.version)) continue;
    for (const e of entry.events) {
      if (e.type === 'turnStarted') {
        for (const [seat, { version }] of latest)
          if (turnSince !== null && version < turnSince) latest.delete(seat);
        turnSince = e.seat === you ? entry.version : null;
      }
      if (e.type === 'handShown' && e.to === you && e.cards) {
        latest.set(e.seat, { seat: e.seat, cards: e.cards, gone: [], version: entry.version });
      }
      if (e.type === 'cardMoved' && e.card !== null) follow(latest, e.card, e.from, e.to);
    }
  }
  return [...latest.values()];
}

/** Only knows what the log tells this player: a card that left face down still counts as there. */
function follow(hands: Map<Seat, ShownHand>, card: CardId, from: Zone, to: Zone) {
  const left = from.zone === 'hand' ? hands.get(from.seat) : undefined;
  if (left?.cards.includes(card)) left.gone = [...left.gone, card];
  const back = to.zone === 'hand' ? hands.get(to.seat) : undefined;
  if (back) back.gone = back.gone.filter((c) => c !== card);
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
