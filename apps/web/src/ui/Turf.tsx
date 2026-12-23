import type { ClearingId } from '@root/engine';
import { memo } from 'react';
import { CLEARING, chance, type Point } from './boardGeometry.ts';

const TUFTS = 13;
/** Building slots, with a little room around them, lie in here. */
const onSlots = ({ x, y }: Point) => y > 16 && Math.abs(x) < 74;
/** Where the pieces stand there is bare earth: grass and stones are only along the rim. */
const places = (id: ClearingId) =>
  Array.from({ length: TUFTS }, (_, i) => {
    const seed = Number(id.slice(1)) * 37 + i * 5;
    const angle = ((i + chance(seed)) / TUFTS) * 2 * Math.PI;
    const round = (axis: number, half: number) => Math.sign(axis) * Math.abs(axis) ** 0.55 * half;
    return {
      x: round(Math.cos(angle), CLEARING.width / 2 - 21 - chance(seed + 1) * 7),
      y: round(Math.sin(angle), CLEARING.height / 2 - 18 - chance(seed + 2) * 7),
      isStone: chance(seed + 3) < 0.35,
      size: 0.8 + chance(seed + 4) * 0.5,
    };
  }).filter((place) => !onSlots(place));

/** What grows in a clearing, so faint that it can't be taken for a piece. */
export const Turf = memo(({ id }: { id: ClearingId }) => (
  <g pointerEvents="none" stroke="var(--color-slot)" fill="none" strokeLinecap="round" opacity={0.34}>
    {places(id).map(({ x, y, isStone, size }) => (
      <path
        key={`${x} ${y}`}
        transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`}
        d={isStone ? 'M-5 2q0-5 5-5t5 5zM-1-1.5l2 1' : 'M-1.5 2q-.5-5-4.5-7M0 2v-9M1.5 2q.5-5 4.5-7'}
        strokeWidth={1.6}
      />
    ))}
  </g>
));
