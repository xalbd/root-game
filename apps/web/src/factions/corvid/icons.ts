import type { Painted } from '../types.ts';

/* The five faces of the tokens, drawn after those in Leder's rulebook. In a 24 by 24 box. */

const INK = '#1c1c1c';
const line = { stroke: INK, strokeWidth: 1 };

export const BOMB: Painted[] = [
  {
    d: 'M8 -2L10 2.6L14.6 -.6L14 4.4L19.4 4.2L15.8 8L19 12L3.6 14.4L4.4 10.6L-1 10L3.2 7L-.6 2.6L5 3.4Z',
    fill: '#ffd23c',
    ...line,
  },
  { d: 'M9 3.6L10.4 6.2L13.6 5.4L12.6 9.6L7 11L6.8 8L4 6.4L7.4 6.2Z', fill: '#f08a24' },
  { d: 'M7 16A7.4 7.4 0 1 0 21.8 16A7.4 7.4 0 1 0 7 16Z', fill: '#4a4048', ...line },
  { d: 'M10 14.4A5 5 0 0 1 14 11.2L14.4 12.6A3.4 3.4 0 0 0 11.4 15Z', fill: '#b9aeb8' },
];
export const SNARE: Painted[] = [
  {
    d: 'M-.6 9.6Q0 18.6 12 21Q24 18.6 24.6 9.6L21.6 13L21 8L18 13.4L16.6 9L14.4 14.4L12 10.4L9.6 14.4L7.4 9L6 13.4L3 8L2.4 13Z',
    fill: '#dfe4ec',
    ...line,
  },
  { d: 'M1 14.6Q4 20.4 12 21Q20 20.4 23 14.6Q19 18.6 12 18.8Q5 18.6 1 14.6Z', fill: '#98a2b3', ...line },
  { d: 'M9.6 15.6H14.4V19.6H9.6Z', fill: '#b5651d', ...line },
  { d: 'M12 2.4L15.4 6H13.2V9H10.8V6H8.6Z', fill: '#b5651d', ...line },
];
export const EXTORTION: Painted[] = [
  {
    d: 'M0 13.6Q3 10.6 6.4 13L18 13.4Q22 11.6 24 14.6Q24.4 20.4 18.4 21.6L7 22Q1.4 21.4 0 13.6Z',
    fill: '#57505c',
    ...line,
  },
  { d: 'M5.6 11.2H18.4V15.4Q12 18.4 5.6 15.4Z', fill: '#e2a51c', ...line },
  { d: 'M5.6 6.6H18.4V10.8Q12 13.8 5.6 10.8Z', fill: '#f2bd2c', ...line },
  {
    d: 'M5.6 3.6A6.4 2.8 0 1 0 18.4 3.6A6.4 2.8 0 1 0 5.6 3.6ZM5.6 3.6V6.4Q12 10 18.4 6.4V3.6Q12 9 5.6 3.6Z',
    fill: '#ffd84e',
    ...line,
  },
  { d: 'M4.4 14.4V19M8.6 15.6V20M13 15.8V20.4M17.4 15.2V19.8', fill: 'none', ...line },
];
export const RAID: Painted[] = [
  {
    d: 'M21.6 -.4L24.2 2L9 17L11 19L9.4 20.6L7 18.4L3.6 22L1.8 20.2L5.4 16.8L3.2 14.6L4.8 13L6.8 14.8Z',
    fill: '#dfe4ec',
    ...line,
  },
  { d: 'M7 18.4L3.6 22L1.8 20.2L5.4 16.8Z', fill: '#c98a2c', ...line },
  { d: 'M4.6 5L6.8 3L21.4 20.2L19 22.2Z', fill: '#6b4a32', ...line },
  { d: 'M9.6 1.4Q2 -2.4 -1 5.4Q-1.6 10.4 1.6 13Q2 8.4 6.8 7.8L10.6 4.6Z', fill: '#e0702c', ...line },
  { d: 'M-1 5.4Q-1.6 10.4 1.6 13Q1.6 9 .4 5Z', fill: '#dfe4ec', ...line },
];
/** The back of every one of them. */
export const FEATHER: Painted[] = [
  {
    d: 'M22.4 .6Q24 10.6 15.4 16.6Q10.4 19.8 5.8 18.6L2.4 23.4L.8 22.2L4.2 17.2Q3.4 11.6 8.8 6.4Q14.4 1.2 22.4 .6Z',
    fill: '#a9b7cc',
    stroke: '#11101c',
    strokeWidth: 1,
  },
  {
    d: 'M20.4 2.6L5 17.6M16.6 6.2V11M13 9.8V14.8M9.6 13V17M16.6 6.2H11.6M13 9.8H8',
    fill: 'none',
    stroke: '#3d4660',
    strokeWidth: 1.2,
  },
];
export const BACK = '#2f2b4a';

/** A wooden warrior, drawn after the real one, around 0,0 with a radius of about 1. */
export const WOODEN = {
  body: 'M-.72 .92L-.7 .1Q-.98-.02-1.02-.2L-.62-.42Q-.5-.98 .1-1Q.72-.96 .74-.3L.78 .92Z',
  lines: 'M-1-.2Q-.7-.14-.5-.16M-.4 .3Q-.1 .5 .3 .3M-.4 .56Q-.1 .76 .3 .56',
  fills:
    'M-.4-.42A.17 .17 0 1 0-.06-.42A.17 .17 0 1 0-.4-.42ZM-.27-.44A.05 .05 0 1 1-.17-.44A.05 .05 0 1 1-.27-.44ZM.2-.42A.17 .17 0 1 0 .54-.42A.17 .17 0 1 0 .2-.42ZM.33-.44A.05 .05 0 1 1 .43-.44A.05 .05 0 1 1 .33-.44Z',
};

/** Leder's own figure, traced from their picture (see public/art). Around 0,0 with a radius of about 1. */
export const FIGURE = {
  path: 'M.10 .56L.08 .56L-.03 .60L-.11 .59L-.20 .55L-.30 .58L-.36 .56L-.38 .55L-.39 .51L-.43 .51L-.45 .50L-.46 .47L-.46 .42L-.48 .38L-.56 .32L-.63 .22L-.82 .04L-.95 -.09L-.99 -.13L-.98 -.13L-.71 -.15L-.68 -.16L-.66 -.17L-.72 -.22L-.90 -.33L-1.00 -.38L-1.09 -.40L-1.10 -.42L-1.09 -.44L-1.07 -.45L-.91 -.47L-.76 -.50L-.57 -.53L-.35 -.58L-.25 -.59L-.10 -.56L.07 -.59L.17 -.60L.36 -.57L.49 -.52L.58 -.48L.68 -.41L.69 -.39L.69 -.36L.94 -.16L.98 -.10L.98 -.04L1.06 -.01L1.08 .01L1.10 .04L1.09 .08L1.06 .11L1.05 .13L1.10 .21L1.10 .24L1.08 .27L1.04 .28L1.05 .34L1.03 .36L.90 .39L.84 .45L.69 .49L.66 .53L.63 .54L.48 .56L.42 .59L.39 .59L.15 .58Z',
  fill: '#915da6',
};
