import type { Suit } from '@root/engine';
import type { Layout } from './boardGeometry.ts';

const LETTERS: [string, Suit | 'bird'][] = [
  ['R', 'bird'],
  ['O', 'mouse'],
  ['O', 'rabbit'],
  ['T', 'fox'],
];
const SIZE = 40;
const PAD = 6;
const WIDTH = LETTERS.length * SIZE + 2 * PAD;

/** The name of the game in the upper right corner, where it is printed. A narrow board has no room for it. */
export function MapTitle({ layout }: { layout: Layout }) {
  if (layout.width < 1000) return null;
  return (
    <g transform={`translate(${layout.width - WIDTH - 12} 9)`} stroke="none">
      <rect width={WIDTH} height={SIZE + 2 * PAD} rx={3} fill="#0006" transform="translate(2 3)" />
      <rect width={WIDTH} height={SIZE + 2 * PAD} rx={3} fill="#f1e4c3" stroke="#8c2f1c" strokeWidth={2} />
      {LETTERS.map(([letter, suit], i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the letters never change
        <g key={i} transform={`translate(${PAD + (i + 0.5) * SIZE} ${PAD + SIZE / 2})`}>
          <rect
            x={3 - SIZE / 2}
            y={3 - SIZE / 2}
            width={SIZE - 6}
            height={SIZE - 6}
            fill={`var(--color-title-${suit})`}
            stroke="#23201a"
            strokeWidth={1.5}
          />
          <text
            className="font-heading"
            y={2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={38}
            fontWeight={700}
            fill="#23201a"
          >
            {letter}
          </text>
        </g>
      ))}
    </g>
  );
}
