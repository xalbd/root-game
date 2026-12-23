import type { ReactNode } from 'react';

/** Around 0,0, drawn after the wreath that stands for points on the printed boards. */
const WREATH =
  'M-2.2 12.4Q-6.0 12.8 -7.4 8.7Q-3.0 8.6 -2.2 12.4ZM-7.2 10.3Q-10.5 12.4 -13.5 9.3Q-9.7 7.3 -7.2 10.3ZM-10.9 6.3Q-13.7 3.6 -11.4 -0.1Q-8.5 3.2 -10.9 6.3ZM-12.6 1.1Q-16.3 -0.0 -15.8 -4.4Q-11.8 -2.7 -12.6 1.1ZM-11.8 -4.3Q-11.6 -8.2 -7.3 -8.8Q-8.0 -4.5 -11.8 -4.3ZM-8.9 -8.9Q-10.4 -12.5 -6.8 -15.0Q-5.5 -10.8 -8.9 -8.9ZM-4.3 -11.8Q-1.2 -14.1 2.1 -11.2Q-1.7 -9.0 -4.3 -11.8ZM2.2 12.4Q3.0 8.6 7.4 8.7Q6.0 12.8 2.2 12.4ZM7.2 10.3Q9.7 7.3 13.5 9.3Q10.5 12.4 7.2 10.3ZM10.9 6.3Q8.5 3.2 11.4 -0.1Q13.7 3.6 10.9 6.3ZM12.6 1.1Q11.8 -2.7 15.8 -4.4Q16.3 -0.0 12.6 1.1ZM11.8 -4.3Q8.0 -4.5 7.3 -8.8Q11.6 -8.2 11.8 -4.3ZM8.9 -8.9Q5.5 -10.8 6.8 -15.0Q10.4 -12.5 8.9 -8.9ZM4.3 -11.8Q1.7 -9.0 -2.1 -11.2Q1.2 -14.1 4.3 -11.8Z';

const LEAF = 'light-dark(#4d6519, #a9c25a)';
const LEAVES = [28, 62, 96, 130];
/** Says that the number after it is points, where there is no room for one inside. Two branches with few leaves, because the wreath can't be recognised this small. */
export const LaurelIcon = () => (
  <svg viewBox="-17 -17 34 34" className="inline size-4.5 shrink-0 align-[-0.25em]" aria-hidden="true">
    {['', 'scale(-1 1)'].map((side) => (
      <g key={side} transform={side} fill={LEAF}>
        <path d="M0 10.5A10.5 10.5 0 0 0 6.3 -8.4" fill="none" stroke={LEAF} strokeWidth={2} />
        {LEAVES.map((at) => (
          <ellipse key={at} cx={10.5} rx={5.5} ry={2.5} transform={`rotate(${90 - at}) rotate(-40 10.5 0)`} />
        ))}
      </g>
    ))}
  </svg>
);

/** Points, as printed on the boards. */
export const Laurel = ({ children, isCurrent = false }: { children: ReactNode; isCurrent?: boolean }) => (
  <span className="relative grid size-[calc(2.25rem*var(--grow,1))] place-content-center text-xs font-bold">
    <svg viewBox="-17 -17 34 34" className="absolute inset-0" aria-hidden="true">
      {isCurrent && <circle r={12} fill="#ffe08a" />}
      <path
        d={WREATH}
        fill="#93b043"
        stroke="light-dark(#3f4d1d, #b9d071)"
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
    </svg>
    <span className={`relative ${isCurrent ? 'text-[#23201a]' : ''}`}>{children}</span>
  </span>
);
