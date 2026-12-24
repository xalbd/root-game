import type { CardId, Seat } from '@root/engine';
import { create } from 'zustand';

/** What someone has opened to read. It is theirs alone: nothing about it is sent. */
export type Detail =
  | { type: 'card'; card: CardId }
  | { type: 'seat'; seat: Seat }
  | { type: 'pile'; pile: 'discard' | 'available' | 'pond' }
  /** One of a player's piles that lies open beside the map. */
  | { type: 'pile'; pile: string; seat: Seat };

interface Details {
  /** The last one is shown, and closing it goes back to the one before. */
  open: Detail[];
}
export const useDetails = create<Details>(() => ({ open: [] }));
const set = useDetails.setState;

const isSame = (a: Detail | undefined, b: Detail) => JSON.stringify(a) === JSON.stringify(b);

/** A second click on the same thing closes it again. */
export const toggleDetail = (detail: Detail) =>
  set(({ open }) => ({ open: isSame(open.at(-1), detail) ? [] : [detail] }));
/** From within another one. */
export const openWithin = (detail: Detail) =>
  set(({ open }) => ({ open: isSame(open.at(-1), detail) ? open : [...open, detail] }));
export const closeDetail = () => set(({ open }) => ({ open: open.slice(0, -1) }));
export const closeDetails = () => set({ open: [] });

/** Which of their own cards someone asked to see, by clicking a stack on their board. A new object each time. */
export const useAskedPile = create<{ asked: { pile: string } | null }>(() => ({ asked: null }));
export const askForPile = (pile: string) => useAskedPile.setState({ asked: { pile } });
