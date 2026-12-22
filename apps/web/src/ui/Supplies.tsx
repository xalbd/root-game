import type { Item, PlayerView } from '@root/engine';
import { type Detail, toggleDetail } from '../lib/details.ts';
import { DISCARD } from '../lib/drop.ts';
import { count, itemName } from '../lib/names.ts';
import { ItemIcon } from './icons.tsx';
import { useDrop } from './useDrag.ts';

/** In the order of the item supply, with how many there are at the start. */
const ITEMS: Item[] = ['boot', 'bag', 'crossbow', 'hammer', 'sword', 'tea', 'coins'];

/** What belongs to nobody: the deck, the discard pile, dominance cards and items. */
export function Supplies({ view }: { view: PlayerView }) {
  const open = (pile: Extract<Detail, { type: 'pile' }>['pile'], label: string, n: number) => (
    <button
      type="button"
      data-zone={pile}
      className="cursor-pointer underline underline-offset-2 disabled:cursor-default disabled:no-underline max-lg:min-h-9"
      disabled={n === 0}
      onClick={() => toggleDetail({ type: 'pile', pile })}
    >
      {label} <strong className="font-semibold tabular-nums">{n}</strong>
    </button>
  );
  const drop = useDrop(DISCARD);
  return (
    <section {...drop} aria-label="Shared supplies" className="panel grid gap-1.5 px-3 py-2 text-sm">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span data-zone="deck">
          Deck <strong className="font-semibold tabular-nums">{view.deckCount}</strong>
        </span>
        {open('discard', 'Discard', view.discard.length)}
        {open('available', 'Dominance', view.available.length)}
      </div>
      <ul aria-label="Items left to craft" className="flex justify-between gap-1">
        {ITEMS.map((item) => {
          const left = view.itemSupply.filter((x) => x.item === item).length;
          return (
            <li
              key={item}
              title={`${itemName(item)}: ${left} left to craft`}
              className={`flex items-center text-xs tabular-nums ${left === 0 ? 'opacity-35' : ''}`}
            >
              <ItemIcon item={item} className="size-6" />
              <span aria-hidden="true">{left}</span>
              <span className="sr-only">
                {itemName(item)}: {count(left, 'left', 'left')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
