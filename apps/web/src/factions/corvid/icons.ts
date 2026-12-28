import type { Painted } from '../types.ts';

/* Leder has these only as tiny pictures, so they are drawn after those in the rulebook and photos of the pieces. In a
 * 24 by 24 box, and up to 3 beyond it. */

export const BOMB: Painted[] = [
  {
    d: 'M9.2 14.4L4 12.4L5.8 10.4L2.8 8.9L5.6 8.7L4 4.8L7 6.8L8-.2L10 5L13.6 1.8L13 5.8L18 5.2L15.4 9.4L12 12Z',
    fill: '#fbc531',
    stroke: '#a8620c',
    strokeWidth: 0.5,
  },
  { d: 'M9.4 12L7.4 9.8L8.8 8.6L9.2 4.8L10.6 7.4L13.2 6.4L12.4 9.4Z', fill: '#fbe58a' },
  { d: 'M2 6.4L3.2 7L2.4 7.8ZM15.2 2.2L16.4 1.6L16 3.4Z', fill: '#fbc531' },
  {
    d: 'M8 17A7.2 7.2 0 1 0 22.4 17A7.2 7.2 0 1 0 8 17Z',
    fill: '#4b403d',
    stroke: '#1b1716',
    strokeWidth: 0.9,
  },
  { d: 'M15.6 23.6Q21.6 22 21.8 16.4Q21.4 12.6 18.6 11Q20 16 15.6 23.6Z', fill: '#241e1f' },
  { d: 'M9.6 16.4Q10 12.2 14.4 11Q12.4 13.4 12.6 15.4Q11 15.2 9.6 16.4Z', fill: '#9a8079' },
];
export const SNARE: Painted[] = [
  {
    d: 'M.6 12.6L1 4.6L3 8.4L4.9 3.2L6.4 8.4L8.6 5.8L9.4 13.4L5 12Z',
    fill: '#8a3c14',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  {
    d: 'M-.2 14.6L.6 11.2L2.8 14L4 11.4L6 15.4L7.4 12.6L9 16.8L11.4 17.6L11.6 21.2Q4.4 20.6-.2 14.6Z',
    fill: '#dfe6f2',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  {
    d: 'M12.4 17.6L14.4 16.4L14.6 10.6L16.8 14.4L17.6 7.6L19.8 11.8L21.2 5L22.8 9L24.4 8.4L24 13.2Q19.4 19.6 12.6 21.4Z',
    fill: '#dfe6f2',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  {
    d: 'M1.6 15.4Q5.6 19.4 11.4 20M12.8 20.2Q19 18 23 12.8',
    fill: 'none',
    stroke: '#8791a6',
    strokeWidth: 0.8,
  },
  {
    d: 'M8.4 15.4L11.4 14.2L14.8 15.4L14.2 18.6L12.8 21.6H10.6L9.2 18.4Z',
    fill: '#c9a184',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  { d: 'M10 16.4H13.4L12.4 19H11Z', fill: '#6b4632' },
];
export const EXTORTION: Painted[] = [
  {
    d: 'M.4 15.8Q-.2 13.4 2.2 13.2L2 11Q2.6 9.4 4.4 10.2L7 12.6L16 13.4L18.6 11.4L23.8 11V20.4L18.6 20.8Q13.6 23.4 8.6 22.6Q4.8 21.6 4 19Q.8 18.4.4 15.8Z',
    fill: '#3f3b42',
    stroke: '#1b1716',
    strokeWidth: 0.8,
  },
  {
    d: 'M5.6 3.4Q10.8 1 16 3.4V15.6Q10.8 18.6 5.6 15.6Z',
    fill: '#f6c52b',
    stroke: '#5e3d05',
    strokeWidth: 0.7,
  },
  { d: 'M5.6 3.4Q10.8 6.2 16 3.4Q10.8 1 5.6 3.4Z', fill: '#ffe678', stroke: '#5e3d05', strokeWidth: 0.6 },
  {
    d: 'M5.6 6.6Q10.8 9.4 16 6.6M5.6 9.8Q10.8 12.6 16 9.8M5.6 12.9Q10.8 15.7 16 12.9',
    fill: 'none',
    stroke: '#a86c0c',
    strokeWidth: 0.7,
  },
  {
    d: 'M4 18.6Q5.4 14.6 8 15.6L9.4 17.6L11.4 15L13 17L15.6 13.6L18.6 15.4L18.2 20.4Q13.6 22.8 9 21.8Q5 21 4 18.6Z',
    fill: '#5b555e',
    stroke: '#1b1716',
    strokeWidth: 0.7,
  },
  { d: 'M9.4 17.8L9.8 20M13 17.2V20M18.8 12.8V19.6', fill: 'none', stroke: '#1b1716', strokeWidth: 0.6 },
];
export const RAID: Painted[] = [
  {
    d: 'M22.6 3.4L20.2 5L8 14.6L2.2 22.4L10.6 17.2L20.6 6.8Z',
    fill: '#d5dae4',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  { d: 'M2.2 22.4L15 11.4', fill: 'none', stroke: '#7f8798', strokeWidth: 0.7 },
  {
    d: 'M15.2 6.4L16.8 5L21.4 10.8L19.8 12.2ZM18.6 7L23 2.6L24.8 4.4L20.4 8.6Z',
    fill: '#d9b45a',
    stroke: '#1b1716',
    strokeWidth: 0.6,
  },
  {
    d: 'M7 4.8L3.4 5.4Q1.4 6 1 2.6Q-3 8.4.6 12.8Q3.2 15.8 7 14Q5 12 6.6 10.4L9.4 9.6Z',
    fill: '#d5dae4',
    stroke: '#1b1716',
    strokeWidth: 0.7,
  },
  {
    d: 'M8.4 3.8L11.2 2.6Q12 .8 9.6-1.4Q16.8-1.8 17.8 3.6Q18.4 7.4 16 9.4Q15.2 7.2 13.2 7L10.6 8.6Z',
    fill: '#d5dae4',
    stroke: '#1b1716',
    strokeWidth: 0.7,
  },
  {
    d: 'M7.2 5L4 5.8Q2.2 8.4 3.6 11.6L6 10.4L9.2 9.4ZM8.6 4L11.6 2.8Q14.4 3.2 15 6.4L13 6.8L10.6 8.4Z',
    fill: '#d97b34',
    stroke: '#1b1716',
    strokeWidth: 0.5,
  },
  { d: 'M6.4 2.4L8.6 1.4L18.8 20L16.4 21.4Z', fill: '#241c1b', stroke: '#1b1716', strokeWidth: 0.6 },
  { d: 'M16 20.6L18.4 19.2L19.4 21.2L17.2 22.4Z', fill: '#d5dae4', stroke: '#1b1716', strokeWidth: 0.5 },
];
export const FACE = '#9a59ab';
/** The back of every one of them. */
export const FEATHER: Painted[] = [
  { d: 'M4.6 26L4.2 25.8L6.6 18.4L7.4 18.8Z', fill: '#eef3fb' },
  {
    d: 'M20.6-1.6Q22.4 6.6 16.8 12.8Q12.6 17.4 6.6 19.6Q4.6 13.4 9 7.4Q13.2 1.6 20.6-1.6Z',
    fill: '#3f7fb0',
    stroke: '#0d0a1c',
    strokeWidth: 0.8,
  },
  { d: 'M20.6-1.6Q22.4 6.6 16.8 12.8Q12.6 17.4 6.6 19.6Q11 12.8 15 7.4Z', fill: '#8d99a6' },
  {
    d: 'M19.8 5.6L15.8 7.6M18.4 9.6L13.4 10.6M15.4 13.4L11 13.8M12 16.2L8.8 16.8M10.6 6.6L13 9M8.2 10.4L10.4 12.6',
    fill: 'none',
    stroke: '#1c3047',
    strokeWidth: 0.7,
  },
  { d: 'M7 11L3.2 11.2L6 13L2.4 14.4L5.6 15.4L3.4 17.6L6.4 18.6Q5.8 14.6 7 11Z', fill: '#eef3fb' },
  { d: 'M20.6-1.6Q12.4 7.6 6.6 19.6', fill: 'none', stroke: '#0d0a1c', strokeWidth: 0.9 },
];
export const BACK = '#2f2166';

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
