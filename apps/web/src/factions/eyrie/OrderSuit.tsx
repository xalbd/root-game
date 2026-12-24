import type { CardSuit } from '@root/engine';
import { TuckedSuit } from '../../ui/board/TuckedCard.tsx';
import { StuckMark } from './StuckMark.tsx';

/** The suit of a card in the Decree, with a small mark at its corner once it is done, or while it can't be done. */
export const OrderSuit = ({
  stuck,
  ...suit
}: {
  suit: CardSuit;
  done: boolean;
  stuck: boolean;
  className: string;
}) => (
  <TuckedSuit {...suit}>{stuck && <StuckMark className="absolute -right-1 -bottom-1 size-3.5" />}</TuckedSuit>
);
