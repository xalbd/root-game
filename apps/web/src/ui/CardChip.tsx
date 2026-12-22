import { type CardId, findCard } from '@root/engine';
import { suitName } from '../lib/names.ts';
import { reads } from './CardZoom.tsx';
import { SuitIcon } from './icons.tsx';

/** A card by its suit and name. Pressing it opens the whole card. */
export function CardChip({ card, onOpen }: { card: CardId; onOpen: (card: CardId) => void }) {
  const info = findCard(card);
  if (!info) return <span className="text-xs">{card}</span>;
  return (
    <button
      type="button"
      {...reads(card)}
      className="inline-flex max-w-full cursor-pointer items-center gap-1 rounded-full border border-edge bg-panel py-0.5 pr-2 pl-0.5 text-xs font-medium hover:bg-paper pointer-coarse:min-h-9"
      onClick={() => onOpen(card)}
    >
      <SuitIcon suit={info.suit} className="size-4.5" />
      <span className="truncate">{info.name}</span>
      <span className="sr-only"> ({suitName(info.suit)}), read the card</span>
    </button>
  );
}
