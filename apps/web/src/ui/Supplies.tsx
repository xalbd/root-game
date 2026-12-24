import { type CardId, findCard, type Item, type PlayerView } from '@root/engine';
import type { ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import { cardArt } from '../lib/art.ts';
import { type Detail, toggleDetail } from '../lib/details.ts';
import { DISCARD } from '../lib/drop.ts';
import { count, itemName } from '../lib/names.ts';
import { CardBack } from './CardBack.tsx';
import { reads } from './CardZoom.tsx';
import { pileZone } from './Flights.tsx';
import { ItemIcon } from './icons.tsx';
import { ITEMS, supplyOf } from './MapItems.tsx';
import { useDrop } from './useDrag.ts';

/** Without its lower half while there is less room. */
const CARD =
  'h-26.5 w-19 in-data-[piles=four]:h-23 in-data-[piles=four]:w-16.5 rounded-md low:h-11.5 low:object-cover low:object-top';

/** What belongs to nobody: the deck, the discard pile, dominance cards and items. `low` makes room for a battle. */
export function Supplies({ view, low }: { view: PlayerView; low: boolean }) {
  const drop = useDrop(DISCARD);
  const taken = discardsTakenBy(view);
  return (
    <section aria-label="Shared supplies" data-low={low || undefined} className="grid gap-2 text-sm">
      <div
        data-piles={taken ? 'four' : undefined}
        className="flex justify-around gap-2 px-3 py-2 data-[piles=four]:gap-1 data-[piles=four]:px-1 max-lg:panel lg:py-1 lg:text-on-wood"
      >
        <div data-zone="deck" className="grid justify-items-center gap-1.5">
          {view.deckCount > 0 ? <CardBack className={`${CARD} card-stack`} /> : <Empty />}
          <Label name="Deck" n={view.deckCount} />
        </div>
        {taken && (
          <div {...drop} className="rounded-md">
            <Pile {...taken} />
          </div>
        )}
        <div {...(taken ? {} : drop)} className="rounded-md">
          <Pile
            opens={{ type: 'pile', pile: 'discard' }}
            zone="discard"
            cards={view.discard}
            label="Discard"
          />
        </div>
        <Pile
          opens={{ type: 'pile', pile: 'available' }}
          zone="available"
          cards={view.available}
          label="Dominance"
        />
      </div>
      <ul
        aria-label="Items left to craft"
        // A map with room for them has them, as printed.
        className="lg:in-[:root:has([data-map-items])]:hidden flex justify-between gap-1 px-3 py-1.5 max-lg:panel lg:rounded-lg lg:bg-[#0003]"
      >
        {ITEMS.map(([item, start]) => (
          <Items
            key={item}
            item={item}
            start={start}
            left={view.itemSupply.filter((x) => x.item === item).length}
          />
        ))}
      </ul>
    </section>
  );
}

/** The pile of a player that everything discarded goes to first. */
function discardsTakenBy({ seats }: PlayerView): Parameters<typeof Pile>[0] | null {
  for (const { seat, faction, piles } of seats) {
    const { discards: pile, piles: called } = factionUi(faction);
    if (pile === undefined) continue;
    return {
      opens: { type: 'pile', seat, pile },
      zone: pileZone(seat, pile),
      cards: piles[pile]?.cards ?? [],
      label: called[pile] ?? pile,
    };
  }
  return null;
}

const Label = ({ name, n }: { name: string; n: number }) => (
  <span className="text-xs">
    {name} <strong className="font-semibold tabular-nums">{n}</strong>
  </span>
);
const Empty = ({ children }: { children?: ReactNode }) => (
  <span className={`${CARD} block border-2 border-dashed border-line lg:border-on-wood/50`}>{children}</span>
);

/** The last card is on top. Clicking spreads out the whole pile. */
function Pile({
  opens,
  zone,
  cards,
  label,
}: {
  opens: Detail;
  /** What finds it for a card on its way there. */
  zone: string;
  cards: CardId[];
  label: string;
}) {
  const top = cards.at(-1);
  return (
    <button
      type="button"
      {...(top ? reads(top) : {})}
      data-zone={zone}
      className="grid cursor-pointer justify-items-center gap-1.5 disabled:cursor-default"
      disabled={!top}
      onClick={() => toggleDetail(opens)}
    >
      {top ? (
        <img
          src={cardArt(top)}
          alt=""
          draggable={false}
          className={`${CARD} ${cards.length > 1 ? 'card-stack' : ''}`}
        />
      ) : (
        <Empty />
      )}
      <Label name={label} n={cards.length} />
      {top && <span className="sr-only">, {findCard(top)?.name} on top, open all</span>}
    </button>
  );
}

/** One picture for each that is left, over a faint one for each that is gone. */
function Items({ item, start, left }: { item: Item; start: number; left: number }) {
  return (
    <li
      title={`${itemName(item)}: ${left} left to craft`}
      data-zone={supplyOf(item)}
      className="relative h-9 w-9.5"
    >
      {Array.from({ length: start }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: places in the supply
          key={i}
          className={`absolute ${i < left ? '' : 'opacity-20 grayscale'}`}
          style={{ left: i * 7, top: i * 5, zIndex: i < left ? 1 : 0 }}
        >
          <ItemIcon item={item} className="size-7.5" />
        </span>
      ))}
      <span className="sr-only">
        {itemName(item)}: {count(left, 'left', 'left')}
      </span>
    </li>
  );
}
