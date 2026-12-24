import type { Painted } from '../types.ts';

/* Drawn after the pieces in Leder's rulebook. In a 24 by 24 box, and up to the edge of the round token around it. */

const DISC = 'M12-3.2A15.2 15.2 0 1 1 12 27.2A15.2 15.2 0 1 1 12-3.2Z';
const FACE =
  'M6.6 3.4C8.4 2.6 10.2 3.4 11 5H13C13.8 3.4 15.6 2.6 17.4 3.4C19.4 4.3 20 6.2 19.6 7.8C22 9.4 23 11.8 22.4 14.2C21.4 18.4 17 20.6 12 20.6S2.6 18.4 1.6 14.2C1 11.8 2 9.4 4.4 7.8C4 6.2 4.6 4.3 6.6 3.4Z';
/** At rest, among waves and reeds. */
export const PEACEFUL_FACE: Painted[] = [
  { d: DISC, fill: '#a3a11f' },
  {
    d: 'M1 5C-1 9-1 15 1 19M23 5C25 9 25 15 23 19M5 1C9-1 15-1 19 1M5 23.4C9 25.4 15 25.4 19 23.4',
    fill: 'none',
    stroke: '#e9e38a',
    strokeWidth: 1.8,
  },
  { d: FACE, fill: '#d8d758', stroke: '#74a9c4', strokeWidth: 2 },
  {
    d: 'M5.4 9.6Q7.4 12 9.4 9.6M14.6 9.6Q16.6 12 18.6 9.6M7.4 14.4Q12 18 16.6 14.4',
    fill: 'none',
    stroke: '#2b3a3f',
    strokeWidth: 1.5,
  },
  { d: 'M3.2 13.4H6V15.2H3.2ZM18 13.4H20.8V15.2H18Z', fill: '#e8935a' },
];
/** Up in arms, among flames. */
export const MILITANT_FACE: Painted[] = [
  { d: DISC, fill: '#a8371c' },
  {
    d: 'M12-3L14 1.4L18.6-1.6L18.4 3.4L24 2.4L21.6 7L27 9L22.6 12L27 15.6L21.6 16.8L24 21.8L18.4 20.8L18.4 25.6L14 22.6L12 27L10 22.6L5.6 25.6L5.6 20.8L0 21.8L2.4 16.8L-3 15.6L1.4 12L-3 9L2.4 7L0 2.4L5.6 3.4L5.4-1.6L10 1.4Z',
    fill: '#e2702a',
  },
  { d: FACE, fill: '#dfdc5a', stroke: '#4a2412', strokeWidth: 1.1 },
  {
    d: 'M4.4 9.8A2.3 2.3 0 1 0 9 9.8A2.3 2.3 0 1 0 4.4 9.8ZM15 9.8A2.3 2.3 0 1 0 19.6 9.8A2.3 2.3 0 1 0 15 9.8ZM10 15.6A2 2.7 0 1 0 14 15.6A2 2.7 0 1 0 10 15.6Z',
    fill: '#e2702a',
    stroke: '#4a2412',
    strokeWidth: 1,
  },
  { d: 'M5 4.6L11 7.4M19 4.6L13 7.4', fill: 'none', stroke: '#1c1c1c', strokeWidth: 2 },
];

/** A wooden warrior, after Leder's photo, around 0,0 with a radius of about 1. */
export const WOODEN = {
  body: 'M-.72 1L-.66 .12Q-.94 .1-.96-.16Q-.98-.38-.84-.5Q-.84-.86-.5-.94Q-.22-.98-.1-.82H.1Q.22-.98 .5-.94Q.84-.86 .84-.5Q.98-.38 .96-.16Q.94 .1 .66 .12L.72 1Z',
  lines: 'M-.8 .04H.8',
  fills:
    'M-.76-.38A.28 .24 0 1 0-.2-.38A.28 .24 0 1 0-.76-.38ZM-.68-.38A.2 .17 0 1 1-.28-.38A.2 .17 0 1 1-.68-.38ZM.2-.38A.28 .24 0 1 0 .76-.38A.28 .24 0 1 0 .2-.38ZM.28-.38A.2 .17 0 1 1 .68-.38A.2 .17 0 1 1 .28-.38ZM-.59-.38A.11 .1 0 1 0-.37-.38A.11 .1 0 1 0-.59-.38ZM.37-.38A.11 .1 0 1 0 .59-.38A.11 .1 0 1 0 .37-.38ZM-.1-.32A.04 .04 0 1 0-.02-.32A.04 .04 0 1 0-.1-.32ZM.02-.32A.04 .04 0 1 0 .1-.32A.04 .04 0 1 0 .02-.32Z',
};

/** Leder's own figure, traced from their picture (see public/art). Around 0,0 with a radius of about 1. */
export const FIGURE = {
  path: 'M.25-.66L.32-.71H.5L.59-.69L.66-.63L.7-.6L.78-.5L.88-.3L.95-.22L1.02-.17L1.04-.13L1.1-.06V-.03L1.05 .12L.99 .21L.77 .44L.64 .54L.51 .61L.31 .68L.06 .71L-.06 .7L-.2 .64L-.48 .45L-.8 .18L-.97-.03L-1.02-.12L-1.1-.26V-.33L-1.02-.36L-.86-.46L-.77-.5L-.43-.59L-.28-.6L-.22-.58L-.08-.6L-.04-.65L.07-.69L.16-.68Z',
  fill: '#ab9a45',
};
