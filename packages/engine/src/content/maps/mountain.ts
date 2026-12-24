import type { MapInfo } from '../../core/types.ts';

/*
 * The Mountain map (Law 25.4). Slots, ruins, paths, river and forests are transcribed from haunt-roll-fail
 * (MIT License), root/maps.scala. Positions are our own.
 */
export const mountain: MapInfo = {
  id: 'mountain',
  name: 'Mountain',
  dealsSuits: true,
  clearings: [
    { id: 'c1', suit: 'fox', x: 95, y: 105, slots: 2, ruin: false },
    { id: 'c2', suit: 'mouse', x: 660, y: 95, slots: 1, ruin: false },
    { id: 'c3', suit: 'rabbit', x: 975, y: 170, slots: 2, ruin: false },
    { id: 'c4', suit: 'rabbit', x: 325, y: 225, slots: 3, ruin: true },
    { id: 'c5', suit: 'fox', x: 545, y: 345, slots: 2, ruin: true },
    { id: 'c6', suit: 'mouse', x: 95, y: 400, slots: 1, ruin: false },
    { id: 'c7', suit: 'mouse', x: 988, y: 440, slots: 1, ruin: false },
    { id: 'c8', suit: 'rabbit', x: 755, y: 470, slots: 3, ruin: true },
    { id: 'c9', suit: 'fox', x: 360, y: 560, slots: 3, ruin: true },
    { id: 'c10', suit: 'rabbit', x: 95, y: 650, slots: 2, ruin: false },
    { id: 'c11', suit: 'mouse', x: 625, y: 680, slots: 1, ruin: false },
    { id: 'c12', suit: 'fox', x: 985, y: 655, slots: 2, ruin: false },
  ],
  paths: [
    ['c1', 'c4'],
    ['c1', 'c6'],
    ['c2', 'c5'],
    ['c2', 'c8'],
    ['c3', 'c7'],
    ['c3', 'c8'],
    ['c4', 'c5'],
    ['c4', 'c9'],
    ['c5', 'c8'],
    ['c5', 'c9'],
    ['c6', 'c10'],
    ['c7', 'c12'],
    ['c8', 'c12'],
    ['c9', 'c10'],
    ['c9', 'c11'],
  ],
  // 25.4.1
  closed: [
    ['c2', 'c3'],
    ['c2', 'c4'],
    ['c4', 'c6'],
    ['c7', 'c8'],
    ['c8', 'c9'],
    ['c11', 'c12'],
  ],
  rivers: [
    ['c3', 'c5'],
    ['c5', 'c10'],
  ],
  forests: [
    { id: 'A', x: 208, y: 248, clearings: ['c1', 'c4', 'c6'] },
    { id: 'B', x: 518, y: 206, clearings: ['c2', 'c5', 'c4'] },
    { id: 'C', x: 685, y: 329, clearings: ['c2', 'c8', 'c5'] },
    { id: 'D', x: 800, y: 305, clearings: ['c2', 'c3', 'c8'] },
    { id: 'E', x: 948, y: 304, clearings: ['c3', 'c7', 'c8'] },
    { id: 'F', x: 425, y: 405, clearings: ['c4', 'c5', 'c9'] },
    { id: 'G', x: 511, y: 482, clearings: ['c5', 'c8', 'c9'] },
    { id: 'H', x: 871, y: 517, clearings: ['c7', 'c12', 'c8'] },
    { id: 'I', x: 235, y: 380, clearings: ['c4', 'c9', 'c10', 'c6'] },
    { id: 'J', x: 766, y: 618, clearings: ['c8', 'c12', 'c11', 'c9'] },
  ].map((f) => ({ ...f, ring: f.clearings })),
  inner: ['c5', 'c8'],
  opposites: [
    ['c1', 'c12'],
    ['c3', 'c10'],
  ],
  tower: 'c5',
};
