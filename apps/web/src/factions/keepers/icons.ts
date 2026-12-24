import type { Relic } from '@root/engine';
import type { Painted } from '../types.ts';

/* Drawn after the pieces in Leder's rulebook. In a 24 by 24 box. */

const INK = '#1c1c1c';
const line = { stroke: INK, strokeWidth: 0.8 };

export const RELIC_ICONS: Record<Relic, Painted[]> = {
  /** A little idol with folded arms. */
  figure: [
    { d: 'M5.6 22.6V15.4Q5.6 12.6 8.6 12H15.4Q18.4 12.6 18.4 15.4V22.6Z', fill: '#8d95a3', ...line },
    { d: 'M6.6 14.4L16.4 18.4M17.6 14.6L7.4 18.6', fill: 'none', stroke: INK, strokeWidth: 1.3 },
    {
      d: 'M12 .8Q17.6 .8 17.8 6Q17.8 8.6 16.2 9.6L15.6 12.6H8.4L7.8 9.6Q6.2 8.6 6.2 6Q6.4 .8 12 .8Z',
      fill: '#e0a37c',
      ...line,
    },
    { d: 'M7.8 5.6H11V8.2H7.8ZM13 5.6H16.2V8.2H13ZM11.4 9.4H12.6V11H11.4Z', fill: INK },
  ],
  /** A slab with worn writing. */
  tablet: [
    { d: 'M3.4 5.4Q4.6 1.4 9 1L13.8 1.4L21.8 17.4L17.4 22.8L10 21.6Z', fill: '#6f8ea6', ...line },
    { d: 'M3.4 5.4Q5.4 2.6 9.6 3.2L17.8 19.4L17.4 22.8L10 21.6Z', fill: '#a9cbe0', ...line },
    {
      d: 'M7.2 7.4L11 7M8.8 10.6L12.6 10.2M10.4 13.8L14.2 13.4M12 17L15.8 16.6',
      fill: 'none',
      stroke: INK,
      strokeWidth: 1.2,
    },
  ],
  /** An acorn of amber on a string. */
  jewelry: [
    {
      d: 'M10.6 9Q1.6 10.4 1.6 5.6Q2.4 .8 9 2.4Q14 4 13.4 8.6Q14.6 2.4 19.4 1.4Q23.6 2.4 21.4 6.4Q18.8 9.6 13.6 9.2',
      fill: 'none',
      stroke: '#8a4b00',
      strokeWidth: 1.3,
    },
    { d: 'M7.2 13.6H17.8Q18 19 12.6 23.2Q7 19 7.2 13.6Z', fill: '#ffb52e', ...line },
    { d: 'M5.8 14Q5.6 8.6 12.4 8.4Q19.2 8.6 19.2 14Q12.4 16 5.8 14Z', fill: '#e8761a', ...line },
    { d: 'M10 16.4Q10 18.8 11.8 20.6', fill: 'none', stroke: '#fff3c4', strokeWidth: 1.4 },
  ],
};

/** A camp with a tower, which shows large what can be recovered there, and small what is on its other side. */
export const waystation = (up: Relic, down: Relic): Painted[] => {
  const within = (parts: Painted[], transform: string) => parts.map((part) => ({ ...part, transform }));
  return [
    {
      d: 'M1.4 22.4L2.6 11.6L1.2 7L4.4 6V11H16V6.6L21 3.6V11.2L22.6 22.4Z',
      fill: '#fffdf8',
      ...line,
    },
    { d: 'M17.4 8L19.6 6.8V9.4H17.4ZM18.2 11.4H20.2V14H18.2Z', fill: '#77777c' },
    { d: 'M9.6 1.4A8 8 0 1 1 9.59 1.4Z', fill: '#ffffff', stroke: '#77777c', strokeWidth: 1.4 },
    ...within(RELIC_ICONS[up], 'translate(3.3 3) scale(.53)'),
    { d: 'M18.6 14.6A4.4 4.4 0 1 1 18.59 14.6Z', fill: '#e9e6dd', stroke: '#77777c', strokeWidth: 1 },
    ...within(RELIC_ICONS[down], 'translate(15.4 15.7) scale(.27)'),
  ];
};

/** A wooden warrior, after the silhouette in the rulebook, around 0,0 with a radius of about 1. */
export const WOODEN = {
  body: 'M-1 .82L-.76-.6Q-.7-.86-.44-.86H.42Q.74-.86 .82-.52L1.06 .8L.5 .92Z',
  lines: 'M-.56-.84L-.24-.44L.06-.86M.08-.86Q.34-.62 .5 .9',
  fills:
    'M-.84 .06A.25 .25 0 1 0-.34 .06A.25 .25 0 1 0-.84 .06ZM-.7 .06A.11 .11 0 1 1-.48 .06A.11 .11 0 1 1-.7 .06ZM-.24 .04A.24 .24 0 1 0 .24 .04A.24 .24 0 1 0-.24 .04ZM-.11 .04A.11 .11 0 1 1 .11 .04A.11 .11 0 1 1-.11 .04Z',
};

/** Leder's own figure, traced from their picture (see public/art). Around 0,0 with a radius of about 1. */
export const FIGURE = {
  path: 'M-.04 -.38L.12 -.45L.24 -.73L.26 -.76L.31 -.78L.35 -.76L.37 -.75L.38 -.73L.39 -.67L.45 -.74L.48 -.75L.50 -.73L.52 -.66L.55 -.67L.58 -.65L.64 -.67L.66 -.67L.69 -.65L.70 -.62L.70 -.52L.68 -.47L.64 -.42L.75 -.28L.77 -.24L.78 -.24L.84 -.25L.88 -.24L.90 -.21L.90 -.15L.94 -.16L.98 -.17L1.03 -.15L1.05 -.13L1.05 -.10L1.04 -.03L1.04 -.02L1.07 -.00L1.08 .01L1.08 .03L1.07 .07L1.09 .10L1.10 .13L1.06 .18L1.01 .24L1.02 .29L1.02 .33L1.00 .36L.97 .38L.93 .40L.77 .43L.67 .48L.50 .53L.12 .64L-.09 .69L-.22 .75L-.30 .77L-.35 .76L-.49 .77L-.67 .74L-.81 .70L-1.02 .61L-1.10 .55L-1.09 .53L-1.06 .50L-1.01 .46L-.94 .44L-.84 .38L-.80 .35L-.74 .29L-.65 .14L-.51 -.05L-.44 -.13L-.22 -.29Z',
  fill: '#8b8d90',
};
