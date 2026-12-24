import type { CardSuit, Item } from '@root/engine';
import { itemArt } from '../lib/art.ts';
import { suitName } from '../lib/names.ts';

const SUITS: Record<CardSuit, string> = {
  fox: 'M3 3l5 4h8l5-4v9l-9 9-9-9z',
  rabbit: 'M7.5 1.5c2 0 3 4 3 7h3c0-3 1-7 3-7s2.2 5 .3 8.3a6.5 6.5 0 1 1-9.6 0c-1.9-3.3-1.7-8.3.3-8.3z',
  mouse:
    'M6 4a4.5 4.5 0 0 1 4.3 3.3 9 9 0 0 1 3.4 0A4.5 4.5 0 1 1 19 12.9 7.2 7.2 0 0 1 12 21a7.2 7.2 0 0 1-7-8.1A4.5 4.5 0 0 1 6 4z',
  frog: 'M7 4.5A3.6 3.6 0 0 1 10.4 6.9H13.6A3.6 3.6 0 1 1 20.2 9.6C21.6 10.8 22.5 12.4 22.5 14C22.5 17.9 17.8 20.5 12 20.5S1.5 17.9 1.5 14C1.5 12.4 2.4 10.8 3.8 9.6A3.6 3.6 0 0 1 7 4.5ZM5.6 8.2A1.4 1.4 0 1 0 8.4 8.2A1.4 1.4 0 1 0 5.6 8.2ZM15.6 8.2A1.4 1.4 0 1 0 18.4 8.2A1.4 1.4 0 1 0 15.6 8.2ZM5 13C6 18 18 18 19 13C16.5 15.4 7.5 15.4 5 13Z',
  bird: 'M2 9.5l4.5-1C7.5 5.5 10 4 13 5c3 1 4 4 4 7l5 6h-6c-2 2-5 2.5-7.5 1.2C5.5 17.7 5 14 6 11z',
};
export const suitPath = (suit: CardSuit) => SUITS[suit];

/** Drawn around 0,0, about 20 wide. */
export const CROWN = 'M-10-6l5 4.5 5-7.5 5 7.5 5-4.5-2 12h-16z';

/** Stands for a number of cards: two of them, with the four suits on the back like the deck. */
export function CardIcon({ className = 'h-4.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 21" className={`shrink-0 ${className}`} aria-hidden="true">
      <g stroke="var(--color-ink)" strokeWidth={1.4} fill="white">
        <rect x={3} y={3} width={12} height={16} rx={2} transform="rotate(-11 9 19)" />
        <rect x={7} y={3} width={12} height={16} rx={2} transform="rotate(7 13 19)" />
      </g>
      <g transform="rotate(7 13 19)">
        <path d="M9 5h4v6h-4z" fill="#d98a45" />
        <path d="M13 5h4v6h-4z" fill="#3f8088" />
        <path d="M9 11h4v6h-4z" fill="#a82a22" />
        <path d="M13 11h4v6h-4z" fill="#e8bf35" />
      </g>
    </svg>
  );
}

/** Stands for ruling, as on the map. */
/** A wooden warrior of nobody in particular, for a number of anybody's. */
export function WarriorIcon({ className = 'h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 14" className={className} aria-hidden="true">
      <path d="M2.5 1l2 2h3l2-2 .8 4.5-1.8 2.2 2.5 5.3H1L3.5 7.7 1.7 5.5z" fill="currentColor" />
    </svg>
  );
}
export function CrownIcon({ className = 'h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="-11 -8.5 22 16" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={CROWN} fill="var(--color-ink)" />
    </svg>
  );
}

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

/** A suit without its name. Say what it means in text beside it. */
export function SuitIcon({ suit, className = 'size-5' }: { suit: CardSuit | 'any'; className?: string }) {
  if (suit === 'any') {
    return (
      <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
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
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx={12} cy={12} r={11.5} fill={`var(--color-suit-${suit})`} stroke="#1c1c1c" strokeWidth={1} />
      <path d={SUITS[suit]} fill={`var(--color-on-${suit})`} transform="translate(4 4) scale(.67)" />
    </svg>
  );
}

/** Say which item it is in text beside it. */
/** Over a damaged item, in a corner, so that it can still be seen what it is. */
export const DamageMark = () => (
  <svg viewBox="0 0 10 10" className="absolute -right-0.5 -bottom-0.5 size-[45%]" aria-hidden="true">
    <circle cx={5} cy={5} r={4.5} fill="#b3261e" stroke="#fff" strokeWidth={0.9} />
    <path d="M3.2 3.2l3.6 3.6M6.8 3.2l-3.6 3.6" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" />
  </svg>
);

/** On whatever has been chosen, in the corner that no other mark uses. */
export const ChosenMark = ({ className = '-top-1.5 -left-1.5 size-4' }: { className?: string }) => (
  <svg viewBox="0 0 10 10" className={`absolute ${className}`} aria-hidden="true">
    <circle cx={5} cy={5} r={4.4} fill="var(--color-ink)" stroke="#fff" strokeWidth={1} />
    <path d="M3 5.2l1.5 1.5 2.6-3.1" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" />
  </svg>
);

/** `item-down` shows the other side of its tile, which is dark. */
export function ItemIcon({ item, className = 'size-8' }: { item: Item; className?: string }) {
  return <img src={itemArt(item)} alt="" draggable={false} className={`shrink-0 ${className}`} />;
}
