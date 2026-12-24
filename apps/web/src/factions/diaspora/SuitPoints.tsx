import type { DiasporaSummary, Suit } from '@root/engine';
import { suitName } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { SuitIcon } from '../../ui/icons.tsx';

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** What a card of each suit is worth in the Evening (Law 16.6.2). */
export const SuitPoints = ({ points }: Pick<DiasporaSummary, 'points'>) => (
  <span className="flex gap-2">
    {SUITS.map((suit) => (
      <span
        key={suit}
        className={`inline-flex items-center gap-0.5 text-sm font-bold tabular-nums ${points[suit] === 0 ? 'text-muted' : ''}`}
      >
        <SuitIcon suit={suit} className={`size-4.5 ${points[suit] === 0 ? 'opacity-40' : ''}`} />
        <span className="sr-only">{suitName(suit)}: </span>
        <LaurelIcon />+{points[suit]}
      </span>
    ))}
  </span>
);
