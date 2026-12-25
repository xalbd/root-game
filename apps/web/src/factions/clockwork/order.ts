import {
  type AutomatonSummary,
  type CardId,
  type CardSuit,
  findCard,
  ORDER,
  type SeatView,
} from '@root/engine';

export const summaryOf = (seat: SeatView) => seat.summary as unknown as AutomatonSummary;
export const orderOf = (seat: SeatView): CardId | null => seat.piles[ORDER]?.cards?.[0] ?? null;
export const suitOf = (card: CardId | null | undefined): CardSuit | null =>
  (card && findCard(card)?.suit) || null;
