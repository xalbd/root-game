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

/** One of the two twelve-sided battle dice, seen from above. It rolls when its number is known. */
export function Die({ value }: { value: number | undefined }) {
  const isRolled = value !== undefined;
  return (
    // Another number is another roll.
    <span key={value ?? 'waiting'} className={`relative grid size-11 ${isRolled ? 'die-rolls' : ''}`}>
      <svg viewBox="-50 -50 100 100" className="col-start-1 row-start-1 drop-shadow" aria-hidden="true">
        <g stroke="var(--color-die-edge)" strokeWidth={3} strokeLinejoin="round">
          <path d={OUTLINE} fill="var(--color-die-side)" />
          <path d={FACE} fill="var(--color-die)" />
          <path d={EDGES} />
        </g>
      </svg>
      <strong className="z-1 col-start-1 row-start-1 place-self-center text-lg leading-none text-[#23201a] tabular-nums">
        {value ?? <span aria-hidden="true">?</span>}
      </strong>
    </span>
  );
}
