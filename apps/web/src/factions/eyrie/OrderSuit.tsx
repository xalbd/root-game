import type { CardSuit } from '@root/engine';
import { SuitIcon } from '../../ui/icons.tsx';
import { StuckMark } from './StuckMark.tsx';

/** The suit of a card in the Decree, with a small mark at its corner once it is done, or while it can't be done. */
export const OrderSuit = ({
  suit,
  done,
  stuck,
  className,
}: {
  suit: CardSuit;
  done: boolean;
  stuck: boolean;
  className: string;
}) => (
  <span className="relative block shrink-0">
    <SuitIcon suit={suit} className={`${className} ${done ? 'opacity-50' : ''}`} />
    {done && (
      <svg viewBox="0 0 24 24" className="absolute -right-1 -bottom-1 size-4" aria-hidden="true">
        <circle cx={12} cy={12} r={11} fill="var(--color-ink)" stroke="var(--color-panel)" strokeWidth={2} />
        <path d="M6.5 12.5l4 4 7-8" fill="none" stroke="var(--color-panel)" strokeWidth={3.5} />
      </svg>
    )}
    {stuck && <StuckMark className="absolute -right-1 -bottom-1 size-3.5" />}
  </span>
);
