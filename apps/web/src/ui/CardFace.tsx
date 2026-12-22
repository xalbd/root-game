import type { CardInfo, CraftCost } from '@root/engine';
import { count } from '../lib/names.ts';
import { ItemIcon, itemName, SuitIcon, SuitPill } from './icons.tsx';

/** A whole card: suit, name, what it does and what it costs to craft. */
export function CardFace({ card }: { card: CardInfo }) {
  const { name, suit, text } = card;
  return (
    <span
      className="flex min-h-39 w-full max-w-72 flex-col gap-1.5 rounded-lg border border-edge border-t-8 bg-panel p-2.5"
      style={{ borderTopColor: `var(--color-suit-${suit})` }}
    >
      <SuitPill suit={suit} />
      <strong className="text-base leading-tight font-semibold">{name}</strong>
      {card.kind === 'item' ? (
        <span className="flex items-center gap-2 text-sm leading-tight">
          <ItemIcon item={card.item} />
          <span>
            {itemName(card.item)}, <span className="whitespace-nowrap">{count(card.points, 'point')}</span>
          </span>
        </span>
      ) : (
        <span className="text-sm">{text}</span>
      )}
      {'cost' in card && (
        <span className="mt-auto flex items-center gap-1 text-xs text-muted">
          <span aria-hidden="true">Cost</span>
          <Cost cost={card.cost} />
        </span>
      )}
    </span>
  );
}

/** One suit per crafting piece needed. */
export function Cost({ cost, className = 'size-4.5' }: { cost: CraftCost; className?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <span className="sr-only">Cost: {costText(cost)}</span>
      {cost.map((suit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same suit can be needed several times
        <SuitIcon key={i} suit={suit} className={className} />
      ))}
    </span>
  );
}

/** "fox, rabbit, mouse", "2 fox" or "4 of any suit" */
export function costText(cost: CraftCost): string {
  return [...Map.groupBy(cost, (suit) => suit)]
    .map(([suit, { length: n }]) => (suit === 'any' ? `${n} of any suit` : n > 1 ? `${n} ${suit}` : suit))
    .join(', ');
}

/** What a card does, in one line. */
export const cardText = (card: CardInfo): string =>
  card.kind === 'item' ? `${itemName(card.item)}, ${count(card.points, 'point')}` : card.text;
