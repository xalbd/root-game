import type { CardSuit, CraftCost, Item } from '@root/engine';
import { type Shape, suitName } from '../lib/names.ts';

/** Player shapes, drawn around 0,0 with a radius of about 1 and sized to look equally heavy. */
const SHAPES: Record<Shape, string> = {
  circle: 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0z',
  square: 'M-.8-.9h1.6q.1 0 .1.1v1.6q0 .1-.1.1h-1.6q-.1 0-.1-.1v-1.6q0-.1.1-.1z',
  triangle: 'M-.12-1.12q.12-.2.24 0l1.08 1.86q.1.2-.12.2h-2.16q-.22 0-.12-.2z',
  diamond: 'M-.1-1.13q.1-.1.2 0l1.03 1.03q.1.1 0 .2l-1.03 1.03q-.1.1-.2 0l-1.03-1.03q-.1-.1 0-.2z',
};
/** The middle of a triangle is lower than the middle of its box. */
export const labelShift = (shape: Shape) => (shape === 'triangle' ? 0.28 : 0);
export const shapePath = (shape: Shape) => SHAPES[shape];

const SUITS: Record<CardSuit, string> = {
  fox: 'M3 3l5 4h8l5-4v9l-9 9-9-9z',
  rabbit: 'M7.5 1.5c2 0 3 4 3 7h3c0-3 1-7 3-7s2.2 5 .3 8.3a6.5 6.5 0 1 1-9.6 0c-1.9-3.3-1.7-8.3.3-8.3z',
  mouse:
    'M6 4a4.5 4.5 0 0 1 4.3 3.3 9 9 0 0 1 3.4 0A4.5 4.5 0 1 1 19 12.9 7.2 7.2 0 0 1 12 21a7.2 7.2 0 0 1-7-8.1A4.5 4.5 0 0 1 6 4z',
  bird: 'M2 9.5l4.5-1C7.5 5.5 10 4 13 5c3 1 4 4 4 7l5 6h-6c-2 2-5 2.5-7.5 1.2C5.5 17.7 5 14 6 11z',
};
export const suitPath = (suit: CardSuit) => SUITS[suit];

/** Drawn around 0,0, about 20 wide. */
export const CROWN = 'M-10-6l5 4.5 5-7.5 5 7.5 5-4.5-2 12h-16z';

export function SuitPill({ suit }: { suit: CardSuit }) {
  return (
    <span
      className="inline-flex w-fit items-center gap-1 rounded-full border border-black/25 py-0.5 pr-2 pl-1.5 text-xs font-semibold"
      style={{ background: `var(--color-suit-${suit})`, color: `var(--color-on-${suit})` }}
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
        <path d={SUITS[suit]} />
      </svg>
      {suitName(suit)}
    </span>
  );
}

/** A suit without its name, for a crafting cost. Say what it means in text beside it. */
export function SuitIcon({ suit }: { suit: CraftCost[number] }) {
  if (suit === 'any') {
    return (
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <circle cx={12} cy={12} r={11} fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth={2} />
        <path
          d="M8 9.5a4 4 0 1 1 5.5 3.7c-1.2.5-1.5 1-1.5 2.3M12 18v.5"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <circle cx={12} cy={12} r={11.5} fill={`var(--color-suit-${suit})`} stroke="#1c1c1c" strokeWidth={1} />
      <path d={SUITS[suit]} fill={`var(--color-on-${suit})`} transform="translate(4 4) scale(.67)" />
    </svg>
  );
}

/** Outlines in a 24 by 24 box. */
const ITEMS: Record<Item, string> = {
  boot: 'M7 3h7v8l5.5 3.5q1.5 1 1.5 3v1.5h-14zM7 19v2h14v-2M7 7h7',
  bag: 'M9 7l-2-4h10l-2 4M9 7h6q5 4.5 5 9.5 0 4.5-4 4.5h-8q-4 0-4-4.5 0-5 5-9.5zM8.5 11h7',
  crossbow: 'M12 3v18M4 10q1-6 8-6t8 6M4 10h16M9.5 21h5M12 3l-2 2.5M12 3l2 2.5',
  hammer: 'M5 4h11l3 3v3h-14zM10 10h3.5v11h-3.5z',
  sword: 'M12 2l2.5 3v10h-5v-10zM6.5 15h11M12 15v6M10 21h4',
  tea: 'M5 10h12v5q0 5-6 5t-6-5zM17 11h1.5q2.5 0 2.5 2.5t-4.5 3M8 3q-1.5 2 0 4M12.5 3q-1.5 2 0 4',
  coins:
    'M3 8a6 2.5 0 1 0 12 0a6 2.5 0 1 0-12 0v8q0 2.5 6 2.5M3 12q0 2.5 6 2.5M9.5 16.5a5.5 2.5 0 1 0 11 0a5.5 2.5 0 1 0-11 0v2q0 2.5 5.5 2.5t5.5-2.5v-2M15 8v5',
  torch: 'M9 12h6l-1.5 9h-3zM12 2q5 4.5 3 10h-6q-2-4.5 3-10z',
};
const ITEM_NAMES: Record<Item, string> = {
  boot: 'Boot',
  bag: 'Bag',
  crossbow: 'Crossbow',
  hammer: 'Hammer',
  sword: 'Sword',
  tea: 'Tea',
  coins: 'Coins',
  torch: 'Torch',
};
export const itemName = (item: Item) => ITEM_NAMES[item];

/** Say which item it is in text beside it. */
export function ItemIcon({ item, className = 'size-8' }: { item: Item; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={ITEMS[item]} />
    </svg>
  );
}
