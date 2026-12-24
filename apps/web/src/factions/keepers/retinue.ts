import { type CardSuit, findCard, type KeepersSummary, type SeatView, type Slot } from '@root/engine';

/** One card in the Retinue. A Faithful Retainer isn't from the deck, and works like a bird card (Law 15.3.5). */
export interface Helper {
  card: string | null;
  name: string;
  suit: CardSuit;
  /** Has acted this turn. */
  done: boolean;
}
export function helpersIn({ summary, piles }: SeatView, slot: Slot): Helper[] {
  const { retainers, day } = summary as KeepersSummary;
  const isNow = day?.slot === slot;
  const loyal = Array.from(
    { length: retainers[slot] },
    (_, i): Helper => ({
      card: null,
      name: 'Faithful Retainer',
      suit: 'bird',
      done: isNow && i < day.retainers,
    }),
  );
  const cards = (piles[slot]?.cards ?? []).map((card): Helper => {
    const { name, suit } = findCard(card) ?? { name: card, suit: 'bird' as const };
    return { card, name, suit, done: isNow && day.cards.includes(card) };
  });
  return [...loyal, ...cards];
}
export const suitsIn = (seat: SeatView, slot: Slot): CardSuit[] => helpersIn(seat, slot).map((h) => h.suit);
