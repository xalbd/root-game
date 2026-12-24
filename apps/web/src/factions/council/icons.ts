import type { Painted } from '../types.ts';

/* Drawn after the pieces in Leder's rulebook. In a 24 by 24 box. */

const INK = '#17181c';
const line = { stroke: INK, strokeWidth: 0.7 };
const edge = { fill: 'none', stroke: '#fffdf8', strokeWidth: 1.1 };

const tent = (flag: string): Painted[] => [
  { d: 'M12 4.6V-.8', ...edge },
  { d: 'M12.2-1.2L17 .9L12.2 2.6Z', fill: flag, stroke: '#fffdf8', strokeWidth: 0.6 },
  { d: 'M3.6 10.4L2.4 21.6H21.6L20.4 10.4Z', fill: '#2f4d86', ...line },
  { d: 'M3.6 10.4H7L6.6 21.6H2.4ZM17.4 10.4H20.4L21.6 21.6H18Z', fill: '#8a5a44' },
  { d: 'M12 3.8L22.8 10H1.2Z', fill: '#4d74b5', ...line },
  { d: 'M12 3.8L5.6 10H1.2ZM12 3.8L14.4 10H9.6ZM12 3.8L22.8 10H18.6Z', fill: '#6d463a' },
  { d: 'M.8 10.6L12 4L23.2 10.6M3.2 10.8L1.4 22.6M20.8 10.8L22.6 22.6', ...edge },
];
/** Its flaps are tied. */
export const CLOSED_TENT: Painted[] = [
  ...tent('#a3202c'),
  { d: 'M9.2 10.4H14.6V21.6H9.2Z', fill: '#26272c', ...line },
  {
    d: 'M7.6 12.2H10.8V13.8H7.6ZM7.6 15.2H10.8V16.8H7.6ZM7.6 18.2H10.8V19.8H7.6Z',
    fill: '#ff8a2e',
  },
];
/** Light falls out of it. */
export const OPEN_TENT: Painted[] = [
  ...tent('#ff7a1e'),
  { d: 'M11.4 9.2L.8 18L4.2 22.2L11.4 9.8L18.8 22.2L22 17.4Z', fill: '#ff7a1e', ...line },
  {
    d: 'M11.4 10L3.4 23.4L5.4 23L6.8 25L8.6 23.4L10.4 25.4L12.2 23.4L14 25.2L15.6 23.2L17.4 24.8L19.6 23.2Z',
    fill: '#ffc93c',
  },
  { d: 'M11.4 11.4L7.4 21.6H15.6Z', fill: '#fff6cf' },
];

/** A wooden warrior, after Leder's photo, around 0,0 with a radius of about 1. */
export const WOODEN = {
  body: 'M-.86 1L-.72 .1Q-.8-.1-.76-.3Q-.74-.86-.38-1.22Q-.06-.92 0-.44Q.06-.92 .38-1.22Q.74-.86 .76-.3Q.8-.1 .72 .1L.86 1Z',
  lines:
    'M-.5-.62L-.42-.36M-.34-.7L-.28-.42M.5-.62L.42-.36M.34-.7L.28-.42M-.12 .14L0 .28L.12 .14M-.34 .56H.34M-.18 .56V.72M.18 .56V.72',
  fills:
    'M-.62 .16A.24 .24 0 1 0-.14 .16A.24 .24 0 1 0-.62 .16ZM-.54 .16A.16 .16 0 1 1-.22 .16A.16 .16 0 1 1-.54 .16ZM.14 .16A.24 .24 0 1 0 .62 .16A.24 .24 0 1 0 .14 .16ZM.22 .16A.16 .16 0 1 1 .54 .16A.16 .16 0 1 1 .22 .16ZM-.42 .16A.08 .08 0 1 0-.26 .16A.08 .08 0 1 0-.42 .16ZM.26 .16A.08 .08 0 1 0 .42 .16A.08 .08 0 1 0 .26 .16Z',
};

/** Leder's own figure, traced from their picture (see public/art). Around 0,0 with a radius of about 1. */
export const FIGURE = {
  path: 'M-.43 -.45L-.35 -.38L-.19 -.22L-.16 -.23L-.12 -.29L-.06 -.32L-.04 -.36L-.01 -.55L.01 -.64L.11 -.92L.14 -1.06L.16 -1.09L.19 -1.09L.23 -1.02L.28 -.85L.44 -.49L.64 .01L.67 .12L.69 .21L.70 .22L.78 .23L.84 .20L.86 .20L.88 .22L.90 .24L.89 .34L.82 .53L.81 .61L.72 .73L.67 .79L.61 .84L.53 .93L.40 1.02L.27 1.07L.04 1.10L-.18 1.10L-.33 1.07L-.45 1.02L-.51 .99L-.55 .95L-.63 .86L-.69 .82L-.72 .76L-.72 .72L-.71 .70L-.66 .69L-.65 .68L-.68 .63L-.72 .54L-.79 .26L-.84 -.27L-.85 -.62L-.86 -.65L-.90 -.69L-.90 -.71L-.89 -.72L-.86 -.74L-.76 -.70L-.61 -.60L-.51 -.50Z',
  fill: '#8b4e34',
};
