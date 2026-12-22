import type { CardId, SeatView } from '@root/engine';
import { actionSpot } from '../../lib/drop.ts';
import { itemName } from '../../lib/names.ts';
import { ItemIcon } from '../icons.tsx';
import { PlayedCard, usePlayed } from '../PlayedCard.tsx';
import { Power } from '../SeatCard.tsx';
import { useDrop } from '../useDrag.ts';
import { BoardPart } from './BoardPart.tsx';
import { ScrollList } from './ScrollList.tsx';

/** Crafted items and lasting effects, and what is left to craft with. Putting a card here crafts it. */
export function CraftedBox({ seat, onCard }: { seat: SeatView; onCard: (card: CardId) => void }) {
  const drop = useDrop(actionSpot('craft'));
  const { usable, rest } = usePlayed(seat.play);
  const cards = (some: CardId[]) =>
    some.map((card) => (
      <li key={card} className="max-w-full">
        <PlayedCard card={card} onOpen={onCard} />
      </li>
    ));
  return (
    <BoardPart
      {...drop}
      aria-label="Crafted"
      className="board-box flex min-h-0 flex-1 flex-col items-center gap-1 px-1.5 pb-1.5"
    >
      <h3 className="font-heading text-sm leading-5">Crafted</h3>
      <p
        className="flex flex-wrap items-center justify-center gap-x-1 text-[0.6875rem]"
        title="Crafting pieces that can still be used this turn, by suit"
      >
        Power <Power crafting={seat.crafting} />
      </p>
      <ScrollList className="relative flex w-full flex-wrap justify-center gap-1.5 p-1">
        {cards(usable)}
        {seat.items.map(({ id, item }) => (
          <li key={id} title={itemName(item)}>
            <ItemIcon item={item} className="size-7" />
            <span className="sr-only">{itemName(item)}</span>
          </li>
        ))}
        {cards(rest)}
      </ScrollList>
    </BoardPart>
  );
}
