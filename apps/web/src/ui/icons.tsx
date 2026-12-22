import type { CardSuit } from '@root/engine';
import type { Shape } from '../lib/names.ts';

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
export const suitName = (suit: CardSuit) => suit.charAt(0).toUpperCase() + suit.slice(1);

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
