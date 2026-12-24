import { type CardId, findCard } from '@root/engine';
import { cardArt } from '../lib/art.ts';
import { suitName } from '../lib/names.ts';
import { reads } from './CardZoom.tsx';
import { SuitIcon } from './icons.tsx';
import { OnCard } from './PlayedCard.tsx';

/** A card by its suit and name. Pressing it opens the whole card. */
export function CardChip({
  card,
  onOpen,
  holds = 0,
  onChoose,
}: {
  card: CardId;
  onOpen: (card: CardId) => void;
  /** Warriors that lie on it. */
  holds?: number;
  /** If it can be chosen now. Then a click does that instead of opening it. */
  onChoose?: (() => void) | undefined;
}) {
  const info = findCard(card);
  if (!info) return <span className="text-xs">{card}</span>;
  return (
    <button
      type="button"
      {...reads(card)}
      className={`inline-flex max-w-full cursor-pointer items-center gap-1 rounded-full border border-edge bg-panel py-0.5 pr-2 pl-0.5 text-xs font-medium hover:bg-paper pointer-coarse:min-h-9 ${onChoose ? 'board-piece-can' : ''}`}
      onClick={onChoose ?? (() => onOpen(card))}
    >
      <SuitIcon suit={info.suit} className="size-4.5" />
      {/* Where there is no room for the name. */}
      <img src={cardArt(card)} alt="" draggable={false} loading="lazy" className="chip-art hidden" />
      <span className="chip-name truncate">{info.name}</span>
      {holds > 0 && <OnCard n={holds} />}
      <span className="sr-only">
        {' '}
        ({suitName(info.suit)}), {onChoose ? 'choose it' : 'read the card'}
      </span>
    </button>
  );
}
