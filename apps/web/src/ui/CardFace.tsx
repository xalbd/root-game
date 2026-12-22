import type { CardInfo, CraftCost } from '@root/engine';
import { count } from '../lib/names.ts';
import { ItemIcon, itemName, SuitIcon, SuitPill } from './icons.tsx';

/** A whole card: suit, name, what it does and what it costs to craft. Large to be read, small for a hand. */
export function CardFace({ card, large = false }: { card: CardInfo; large?: boolean }) {
  const { name, suit, text } = card;
  return (
    <span
      className={`flex flex-col gap-1 rounded-lg border border-edge border-t-8 bg-panel p-2 ${large ? 'min-h-39 w-full max-w-72' : 'h-39 w-40'}`}
      style={{ borderTopColor: `var(--color-suit-${suit})` }}
    >
      <SuitPill suit={suit} />
      <strong className="text-sm leading-tight font-semibold">{name}</strong>
      {card.kind === 'item' ? (
        <span className="flex items-center gap-2 text-xs leading-tight">
          <ItemIcon item={card.item} />
          <span>
            {itemName(card.item)}, <span className="whitespace-nowrap">{count(card.points, 'point')}</span>
          </span>
        </span>
      ) : (
        <span className={large ? 'text-sm' : 'text-[0.6875rem] leading-tight'}>{text}</span>
      )}
      {'cost' in card && <Cost cost={card.cost} />}
    </span>
  );
}

/** One suit per crafting piece needed. */
function Cost({ cost }: { cost: CraftCost }) {
  return (
    <span className="mt-auto flex items-center gap-1 text-xs text-muted">
      <span aria-hidden="true">Cost</span>
      <span className="sr-only">Cost: {costText(cost)}</span>
      {cost.map((suit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same suit can be needed several times
        <SuitIcon key={i} suit={suit} />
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
