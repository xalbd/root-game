import type { FactionId, Suit } from '@root/engine';
import { chance, type Tree } from './boardGeometry.ts';
import { AutumnTree, Pines } from './Scenery.tsx';
import { WoodenShape } from './Wooden.tsx';

const WIDTH = 640;
const HEIGHT = 340;
const CLEARING = { x: WIDTH / 2, y: 238, width: 400, height: 112 };
const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** How far out of the clearing's middle: 1 is its edge. */
const reach = (x: number, y: number) =>
  (Math.abs((x - CLEARING.x) / (CLEARING.width / 2)) ** 4 +
    Math.abs((y - CLEARING.y) / (CLEARING.height / 2)) ** 4) **
  (1 / 4);

/** Pines by row, with room for the title and the clearing. */
const ROWS: Tree[][] = Array.from({ length: 24 }, (_, row) =>
  Array.from({ length: 34 }, (_, col) => {
    const n = row * 211 + col * 3;
    return {
      x: (col + (row % 2) / 2) * 20 + (chance(n) - 0.5) * 10 - 10,
      y: row * 15 + (chance(n + 1) - 0.5) * 8 + 4,
      size: 1 + chance(n + 2) * 0.5,
    };
  }).filter(({ x, y }) => reach(x, y) > 1.2 && Math.hypot((x - WIDTH / 2) / 165, (y - 80) / 76) > 1),
);

const RIM = Array.from({ length: 46 }, (_, i) => {
  const angle = (i / 46) * 2 * Math.PI;
  const round = (v: number, half: number) => Math.sign(v) * Math.abs(v) ** 0.5 * half;
  return {
    x: CLEARING.x + round(Math.cos(angle), CLEARING.width / 2 + 4 + chance(i) * 9),
    y: CLEARING.y + round(Math.sin(angle), CLEARING.height / 2 + 4 + chance(i + 50) * 7),
    size: 1 + chance(i + 99) * 0.5,
    suit: SUITS[Math.floor(chance(i + 150) * SUITS.length)] ?? 'fox',
  };
}).toSorted((a, b) => a.y - b.y);

/** The wooden pieces of all factions in a clearing of the woodland. Decoration only. */
export function TitleScene({ factions }: { factions: readonly FactionId[] }) {
  const step = (CLEARING.width - 40) / factions.length;
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="w-full rounded-xl shadow-[0_4px_0_#0005,0_12px_24px_#0007]"
      aria-hidden="true"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <rect width={WIDTH} height={HEIGHT} fill="var(--color-forest)" />
      {ROWS.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows never change
        <Pines key={i} trees={row} dark={i % 2 === 0} />
      ))}
      <rect
        x={CLEARING.x - CLEARING.width / 2}
        y={CLEARING.y - CLEARING.height / 2}
        width={CLEARING.width}
        height={CLEARING.height}
        rx={44}
        fill="var(--color-parchment)"
        stroke="#1c1c1c"
        strokeWidth={3}
      />
      {RIM.map((t) => (
        <AutumnTree key={`${t.x},${t.y}`} {...t} />
      ))}
      {factions.map((faction, i) => (
        <g
          key={faction}
          transform={`translate(${CLEARING.x + (i - (factions.length - 1) / 2) * step} ${CLEARING.y - 4}) scale(38)`}
        >
          <ellipse cy={1.14} rx={0.85} ry={0.2} fill="#0003" />
          <WoodenShape faction={faction} />
        </g>
      ))}
    </svg>
  );
}
