import type { Item, Option } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { itemName, itemsInText, join } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { reads } from '../CardZoom.tsx';
import { ItemIcon } from '../icons.tsx';

interface Props {
  option: Option;
  /** Whose picture it has. Pointing at it shows the whole card. */
  card: string;
  name: string;
  items: readonly Item[];
  /** What is special about them, in a few words and in whole sentences. */
  short: string;
  text: string;
  /** How far down the animal is on the card. */
  top?: string;
}
/** One of a dozen characters to choose from, in two rows. The print on their cards is too small to read here. */
export function SmallChoice({ option, card, name, items, short, text, top = '30%' }: Props) {
  return (
    <button
      type="button"
      {...reads(card)}
      className="board-piece board-piece-can min-w-0 overflow-hidden bg-[#fffdf8] text-[#23201a]"
      onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
    >
      <span className="flex h-full w-full">
        {/* The animal on the card. */}
        <span
          className="h-full w-11 shrink-0 bg-size-[auto_205%]"
          style={{ backgroundImage: `url("${cardArt(card)}")`, backgroundPosition: `47% ${top}` }}
        />
        <span className="min-w-0 flex-1 px-0.5 pt-0.5 text-center text-[0.6875rem] leading-3">
          <strong className="block font-heading text-sm leading-4 font-normal">{name}</strong>
          <span className="sr-only">, with {join(itemsInText(items))}. </span>
          <span aria-hidden="true" className="flex justify-center gap-0.5">
            {items.map((item, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: some have two of an item
              <span key={i} title={itemName(item)}>
                <ItemIcon item={item} className="size-5" />
              </span>
            ))}
          </span>
          {short}
          <span className="sr-only">. {text}</span>
        </span>
      </span>
    </button>
  );
}
