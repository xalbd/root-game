import type { SeatView } from '@root/engine';
import { factionUi } from '../../factions/index.ts';
import { openWithin } from '../../lib/details.ts';
import { count } from '../../lib/names.ts';
import { SuitCounts } from '../OwnCards.tsx';

export const revealedBy = ({ faction, piles }: SeatView) =>
  piles[factionUi(faction).reveals ?? '']?.cards ?? [];

/** The cards that lie face up before a player until Evening (Law 21.25). A click lays them out. */
export function Revealed({ seat }: { seat: SeatView }) {
  const pile = factionUi(seat.faction).reveals;
  const cards = revealedBy(seat);
  if (pile === undefined || cards.length === 0) return null;
  return (
    <button
      type="button"
      title={`${count(cards.length, 'card')} revealed this turn. Click to see them.`}
      className="-my-1 flex min-h-6 cursor-pointer items-center gap-1.5 underline decoration-dotted underline-offset-2"
      onClick={() => openWithin({ type: 'pile', seat: seat.seat, pile })}
    >
      Revealed <SuitCounts cards={cards} />
    </button>
  );
}
