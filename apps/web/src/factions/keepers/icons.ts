import type { Relic } from '@root/engine';
import type { Painted } from '../types.ts';

/* Leder has these only as tiny pictures, so they are drawn after those in the rulebook and photos of the pieces. In a
 * 24 by 24 box, and up to 3 beyond it. */

export const RELIC_ICONS: Record<Relic, Painted[]> = {
  /** A little idol with folded arms. */
  figure: [
    {
      d: 'M3.2 24L5.6 12.4L9 9.8H15L18.4 12.4L20.6 24Z',
      fill: '#8e949d',
      stroke: '#1b1716',
      strokeWidth: 0.8,
    },
    { d: 'M3.2 24L3.8 21.2L7 22L10 21L13.6 22L17 21L20 21.4L20.6 24Z', fill: '#3b3a40' },
    { d: 'M6 12.6L9 9.8H15L18 12.6L12 14.4Z', fill: '#c08a72' },
    { d: 'M5.4 17.2Q11 17 17.6 13.4M12.4 16.2L18.6 18.4', fill: 'none', stroke: '#1b1716', strokeWidth: 1.1 },
    {
      d: 'M12-1.6Q15.2-1.8 17 1.4Q18.6 4 17.4 7Q16 10.6 12.2 10.6Q8 10.6 6.6 7Q5.6 4 7-.0Q9-1.6 12-1.6Z',
      fill: '#dd9169',
      stroke: '#1b1716',
      strokeWidth: 0.8,
    },
    {
      d: 'M7.2 5.2A2 2 0 1 0 11.2 5.2A2 2 0 1 0 7.2 5.2ZM13 4.8A2 2 0 1 0 17 4.8A2 2 0 1 0 13 4.8Z',
      fill: '#1b1716',
    },
    { d: 'M10.4 8.6Q12 9.4 13.8 8.4', fill: 'none', stroke: '#5b3a30', strokeWidth: 0.8 },
  ],
  /** A slab with worn writing. */
  tablet: [
    {
      d: 'M2.6 9.6Q1.4 3.6 5.6 1.4L16.8 23L9.6 24.2L5 12Z',
      fill: '#3d4650',
      stroke: '#1b1716',
      strokeWidth: 0.6,
    },
    {
      d: 'M4 6.4Q4.6.6 9.6-.8Q14-1.2 16.4 3L23.4 20L10.2 22.4L4.6 10Q3.6 8.2 4 6.4Z',
      fill: '#8fbcdc',
      stroke: '#1b1716',
      strokeWidth: 0.5,
    },
    { d: 'M10.2 22.4L23.4 20L23.6 22L10 24.8Z', fill: '#23272c', stroke: '#1b1716', strokeWidth: 0.6 },
    {
      d: 'M4.6 6.4Q5.2 1.2 9.8-.1Q13.6-.4 15.8 3.4L22.4 19.4',
      fill: 'none',
      stroke: '#f1f7fc',
      strokeWidth: 0.7,
    },
    {
      d: 'M7.6 5.4L13.6 4.2M8.2 8.2L15 6.8M9.6 11.2L16.2 9.8M10.8 14.2L17.4 12.8M12 17.2L18.6 15.8',
      fill: 'none',
      stroke: '#47687f',
      strokeWidth: 0.8,
    },
  ],
  /** An acorn of amber on a string. */
  jewelry: [
    {
      d: 'M4.6 11.8Q-1.8 11.4-1.2 6.2Q1-.4 8.4-.6Q14-.2 14.6 5L14.4 7.6M14.6 4Q15.8-1 20-1Q23.6 0 22 3.2Q19.6 5.6 14.8 3.4',
      fill: 'none',
      stroke: '#f4b04a',
      strokeWidth: 1,
    },
    { d: 'M9.6-1.4L14.4 1L14.2 3.4L9.4.8Z', fill: '#cf5f1f', stroke: '#7a3208', strokeWidth: 0.4 },
    {
      d: 'M6 14.6H17.8Q18.4 21.6 13.8 23.2L13.2 25.8L11.4 23.6Q6 22 6 14.6Z',
      fill: '#f7c257',
      stroke: '#7a3208',
      strokeWidth: 0.7,
    },
    { d: 'M8 16.2Q8.2 20 10.4 21.6', fill: 'none', stroke: '#fff3c8', strokeWidth: 1.3 },
    {
      d: 'M4.4 14.8Q4 9.6 9.8 8.6L10.4 5.8L13 6.4L13 8.4Q19 9 19.4 13.8Q12 16.8 4.4 14.8Z',
      fill: '#e2791f',
      stroke: '#7a3208',
      strokeWidth: 0.7,
    },
    {
      d: 'M6.6 14.8L11.6 8.8M10.6 15.4L15.4 9.4M14.6 15.2L18 11.2M7 10.6L11.4 15.4M10.6 9L16 14.8',
      fill: 'none',
      stroke: '#9c4710',
      strokeWidth: 0.5,
    },
  ],
};
/** Which of those parts make its outline. */
const OUTLINE: Record<Relic, number[]> = { figure: [0, 4], tablet: [0, 1, 2], jewelry: [2, 4] };

/** The camp as it is printed, around a disc for each side. */
const CAMP =
  'M68.7 52.7L68.7 51.1L68.7 48L72.2 49.7L72.2 54.1L68.7 52.7M66.5 52L62.2 50.4L62.2 45L66.5 46.9L66.5 52M78 65.6L75.9 45.9L75 45.5L74.3 35.8L74.2 34.5L73.9 30.5L67.8 33.5L73 35.4L73.8 45L68 42.6L67.9 40.3L67.8 39L67.5 35L61.3 38L66.6 39.9L66.7 42L60.2 39.3C60.4 40.3 60.5 41.2 60.5 42.2C60.5 50.9 53.4 57.9 44.7 57.9C37.1 57.9 30.7 52.5 29.3 45.3L28.5 45.6L26.9 46.3L27.3 43.4L27.4 42L27.9 38.1L21.3 39.8L26.1 42.7L25.6 46.9L23.9 47.6L21.9 65.6L55.2 65.6C55.2 65.3 55.2 65 55.2 64.7C55.2 60.4 58.7 56.9 63 56.9C67.3 56.9 70.8 60.4 70.8 64.7C70.8 65 70.8 65.3 70.8 65.6L78 65.6';
const DISC = 'M44.7 28.5a13.7 13.7 0 1 0 .01 0Z';
const SMALL_DISC = 'M63 57.9a6.8 6.8 0 1 0 .01 0Z';

/** Shows large what can be recovered there, and small, as an outline, what is on its other side. */
export const waystation = (up: Relic, down: Relic): Painted[] => [
  ...[CAMP, DISC, SMALL_DISC].map((d) => ({
    d,
    fill: '#fff',
    transform: 'translate(12 12) scale(.42) translate(-50 -50)',
  })),
  ...RELIC_ICONS[up].map((part) => ({ ...part, transform: 'translate(4.5 3.4) scale(.44)' })),
  ...OUTLINE[down].map((i) => ({
    d: RELIC_ICONS[down][i]?.d ?? '',
    fill: '#77797f',
    transform: 'translate(15.3 16) scale(.18)',
  })),
];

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
