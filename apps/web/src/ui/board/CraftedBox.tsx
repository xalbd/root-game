import type { CardId, Item, SeatView } from '@root/engine';
import { factionUi } from '../../factions/index.ts';
import { mentions, thingOf } from '../../lib/choose.ts';
import { actionSpot } from '../../lib/drop.ts';
import { itemName } from '../../lib/names.ts';
import { countOn } from '../../lib/onCards.ts';
import { craftedOf } from '../Flights.tsx';
import { ItemIcon } from '../icons.tsx';
import { PlayedCard, usePlayed } from '../PlayedCard.tsx';
import { useDrop } from '../useDrag.ts';
import { BoardItem } from './BoardItem.tsx';
import { BoardPart } from './BoardPart.tsx';
import { Heading } from './Heading.tsx';
import { ScrollList } from './ScrollList.tsx';
import { useAsked } from './useAsked.ts';

/** So many cards are in sight at once. */
const ROOM = 4;

/** Lasting effects first, because they can still be used, then crafted items. Putting a card here crafts it. */
/** Items that are more than crafted ones have a place of their own on the board. */
export function CraftedBox({ seat, onCard }: { seat: SeatView; onCard: (card: CardId) => void }) {
  const drop = useDrop(actionSpot('craft'));
  const { decision } = useAsked();
  const { usable, rest } = usePlayed(seat.play);
  const isFull = seat.play.length > 2;
  const cards = (some: CardId[]) =>
    some.map((card) => (
      <li key={card} className={`w-full ${isFull ? 'flex max-h-7.5 min-h-4.75 flex-1' : ''}`}>
        <PlayedCard card={card} onOpen={onCard} isLow={isFull} holds={countOn(seat, card)} />
      </li>
    ));
  const { usesItems } = factionUi(seat.faction);
  const items = (usesItems ? [] : seat.items).toSorted((a, b) => a.item.localeCompare(b.item));
  const hasCards = seat.play.length > 0;
  // Beside the heading they stay in sight whatever the cards take, and slide over each other when there are many.
  const isAsked = (id: string, item: Item) =>
    decision?.options.some((o) => mentions(o, thingOf({ type: 'item', id, item }))) ?? false;
  const icons = items.map((held, i) => {
    const { id, item, exhausted } = held;
    const size = hasCards ? 'size-5' : 'size-6';
    const name = exhausted ? `${itemName(item)}, face down` : itemName(item);
    return (
      <li
        key={id}
        data-item={id}
        title={name}
        className={hasCards ? 'min-w-1.5 last:shrink-0' : items[i - 1]?.item === item ? '-ml-4' : ''}
      >
        {isAsked(id, item) ? (
          <BoardItem seat={seat.seat} held={held} className={size} isSmall={hasCards} />
        ) : (
          <>
            <ItemIcon item={item} className={`max-w-none ${size} ${exhausted ? 'item-down' : ''}`} />
            <span className="sr-only">{name}</span>
          </>
        )}
      </li>
    );
  });
  return (
    <BoardPart
      {...drop}
      aria-label="Crafted"
      data-zone={craftedOf(seat.seat)}
      className="board-box flex min-h-0 min-w-0 flex-1 flex-col items-center px-0.5 pb-1"
    >
      <div className="flex w-full items-center justify-center gap-1 px-0.5">
        <Heading part="crafted" className="text-sm leading-5 whitespace-nowrap">
          Crafted{seat.play.length > ROOM && ` ${seat.play.length}`}
        </Heading>
        {hasCards && items.length > 0 && <ul className="flex min-w-0">{icons}</ul>}
      </div>
      <ScrollList
        // Many share the height, as far as it goes.
        className={`relative flex w-full px-0.5 ${isFull ? 'flex-1 flex-col gap-px py-px' : 'flex-wrap justify-center gap-0.5 py-0.5'}`}
      >
        {cards(usable)}
        {cards(rest)}
        {!hasCards && icons}
      </ScrollList>
    </BoardPart>
  );
}
