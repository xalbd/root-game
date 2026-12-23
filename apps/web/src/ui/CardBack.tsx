import type { CardSuit } from '@root/engine';
import { suitPath } from './icons.tsx';

/** As on the real cards: an animal of each suit in its own corner of a tree. */
const CORNERS: { suit: CardSuit; x: number; y: number; ground: string; animal: string }[] = [
  { suit: 'mouse', x: 0, y: 0, ground: '#d98a45', animal: '#fbe3cf' },
  { suit: 'bird', x: 30, y: 0, ground: '#3f8088', animal: '#a9dbe6' },
  { suit: 'fox', x: 0, y: 42, ground: '#a82a22', animal: '#f4d9cf' },
  { suit: 'rabbit', x: 30, y: 42, ground: '#e8bf35', animal: '#6b4a1c' },
];

/** Our own drawing: Leder hasn't published theirs. */
export const CardBack = ({ className }: { className: string }) => (
  <span
    aria-hidden="true"
    className={`block overflow-hidden border-3 border-white bg-[#2b1d16] ${className}`}
  >
    <svg viewBox="0 0 60 84" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden="true">
      {CORNERS.map(({ suit, x, y, ground, animal }) => (
        <g key={suit} transform={`translate(${x} ${y})`}>
          <rect width={30} height={42} fill={ground} />
          <path d={suitPath(suit)} transform="translate(15 21) scale(.85) translate(-12 -12)" fill={animal} />
        </g>
      ))}
      <path d="M28.4 0h3.4l-.6 38 28.8-3v3.5l-28.5 5 .8 40.5h-5l.8-40.5-28.1-4v-3.5l28.4 2z" fill="#2b1d16" />
    </svg>
  </span>
);
