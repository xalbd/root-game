const SWORD = 'M-1.8 7v-16l1.8-4 1.8 4v16h3.7v3h-3.7v5h-3.6v-5h-3.7v-3z';

/** Two crossed swords in a circle: a battle is here, or can be. */
export const Swords = ({ r, fill }: { r: number; fill: string }) => (
  <g transform={`scale(${r / 20})`}>
    <circle r={20} fill={fill} stroke="#fff" strokeWidth={3} />
    <g fill="#fff">
      <path d={SWORD} transform="rotate(45) scale(.85)" />
      <path d={SWORD} transform="rotate(-45) scale(.85)" />
    </g>
  </g>
);
