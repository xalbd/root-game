import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';

const SIDES = 5;
/** A corner of a regular shape around the middle, with one corner at the top. */
const corner = (i: number, of: number, radius: number) => {
  const angle = (2 * Math.PI * i) / of - Math.PI / 2;
  return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
};
const ring = (of: number, radius: number) =>
  `M${Array.from({ length: of }, (_, i) => corner(i, of, radius)).join('L')}z`;
const OUTLINE = ring(2 * SIDES, 48);
const FACE = ring(SIDES, 31);
const EDGES = Array.from(
  { length: SIDES },
  (_, i) => `M${corner(i, SIDES, 31)}L${corner(i, SIDES, 48)}`,
).join('');

/** One of the two twelve-sided battle dice, seen from above. For use within an SVG, around 0,0 and 96 wide. */
export const DieShape = () => (
  <g stroke="var(--color-die-edge)" strokeWidth={3} strokeLinejoin="round">
    <path d={OUTLINE} fill="var(--color-die-side)" />
    <path d={FACE} fill="var(--color-die)" />
    <path d={EDGES} />
  </g>
);

/** The same outside the map, in a ring of its player's colour. It rolls when its number is known. */
export function Die({ value, faction }: { value: number | undefined; faction: FactionId }) {
  const isRolled = value !== undefined;
  return (
    // Another number is another roll.
    <span key={value ?? 'waiting'} className={`relative grid size-12 ${isRolled ? 'die-rolls' : ''}`}>
      <svg viewBox="-62 -62 124 124" className="col-start-1 row-start-1 drop-shadow" aria-hidden="true">
        <circle r={60} fill={`var(--color-player-${factionUi(faction).color})`} />
        <DieShape />
      </svg>
      <strong className="z-1 col-start-1 row-start-1 place-self-center text-lg leading-none text-[#23201a] tabular-nums">
        {value ?? <span aria-hidden="true">?</span>}
      </strong>
    </span>
  );
}
