import type { CardId, SeatView } from '@root/engine';
import { actionSpot } from '../../lib/drop.ts';
import { itemName } from '../../lib/names.ts';
import { ItemIcon } from '../icons.tsx';
import { PlayedCard, usePlayed } from '../PlayedCard.tsx';
import { useDrop } from '../useDrag.ts';
import { BoardPart } from './BoardPart.tsx';
import { ScrollList } from './ScrollList.tsx';

/** Lasting effects first, because they can still be used, then crafted items. Putting a card here crafts it. */
export function CraftedBox({ seat, onCard }: { seat: SeatView; onCard: (card: CardId) => void }) {
  const drop = useDrop(actionSpot('craft'));
  const { usable, rest } = usePlayed(seat.play);
  const cards = (some: CardId[]) =>
    some.map((card) => (
      <li key={card} className="max-w-full [&_button]:gap-0.75 [&_button]:pr-1.5 [&_button]:text-[0.6875rem]">
        <PlayedCard card={card} onOpen={onCard} />
      </li>
    ));
  const items = seat.items.toSorted((a, b) => a.item.localeCompare(b.item));
  return (
    <BoardPart
      {...drop}
      aria-label="Crafted"
      className="board-box flex min-h-0 flex-1 flex-col items-center px-0.5 pb-1"
    >
      <h3 className="font-heading text-sm leading-5">Crafted</h3>
      <ScrollList className="relative flex w-full flex-wrap justify-center gap-x-1 gap-y-1.5 px-0.75 py-1">
        {cards(usable)}
        {cards(rest)}
        {items.map(({ id, item }, i) => (
          // The same ones lie on each other.
          <li key={id} title={itemName(item)} className={items[i - 1]?.item === item ? '-ml-4' : ''}>
            <ItemIcon item={item} className="size-6" />
            <span className="sr-only">{itemName(item)}</span>
          </li>
        ))}
      </ScrollList>
    </BoardPart>
  );
}
