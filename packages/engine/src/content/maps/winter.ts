import type { MapInfo } from '../../core/types.ts';

/*
 * The Winter map (Law 25.2). Slots, ruins, paths, river and forests are transcribed from haunt-roll-fail (MIT License),
 * root/maps.scala. Positions are our own, as on the Autumn map.
 */
export const winter: MapInfo = {
  id: 'winter',
  name: 'Winter',
  dealsSuits: true,
  clearings: [
    { id: 'c1', suit: 'fox', x: 95, y: 105, slots: 1, ruin: false },
    { id: 'c2', suit: 'rabbit', x: 400, y: 205, slots: 2, ruin: false },
    { id: 'c3', suit: 'mouse', x: 695, y: 110, slots: 2, ruin: false },
    { id: 'c4', suit: 'fox', x: 985, y: 175, slots: 1, ruin: false },
    { id: 'c5', suit: 'mouse', x: 95, y: 385, slots: 1, ruin: false },
    { id: 'c6', suit: 'fox', x: 395, y: 425, slots: 3, ruin: true },
    { id: 'c7', suit: 'rabbit', x: 690, y: 355, slots: 3, ruin: true },
    { id: 'c8', suit: 'mouse', x: 988, y: 415, slots: 1, ruin: false },
    { id: 'c9', suit: 'rabbit', x: 95, y: 645, slots: 2, ruin: false },
    { id: 'c10', suit: 'mouse', x: 390, y: 665, slots: 2, ruin: true },
    { id: 'c11', suit: 'fox', x: 690, y: 595, slots: 2, ruin: true },
    { id: 'c12', suit: 'rabbit', x: 985, y: 655, slots: 2, ruin: false },
  ],
  paths: [
    ['c1', 'c2'],
    ['c1', 'c5'],
    ['c1', 'c6'],
    ['c2', 'c3'],
    ['c3', 'c4'],
    ['c4', 'c7'],
    ['c4', 'c8'],
    ['c5', 'c9'],
    ['c6', 'c9'],
    ['c6', 'c10'],
    ['c7', 'c11'],
    ['c7', 'c12'],
    ['c8', 'c12'],
    ['c9', 'c10'],
    ['c10', 'c11'],
    ['c11', 'c12'],
  ],
  rivers: [
    ['c5', 'c6'],
    ['c6', 'c7'],
    ['c7', 'c8'],
  ],
  // The river divides them like a path (25.2.1).
  forests: [
    { id: 'A', x: 545, y: 300, clearings: ['c1', 'c2', 'c3', 'c4', 'c7', 'c6'] },
    { id: 'B', x: 236, y: 324, clearings: ['c1', 'c6', 'c5'] },
    { id: 'C', x: 862, y: 330, clearings: ['c4', 'c8', 'c7'] },
    { id: 'D', x: 222, y: 480, clearings: ['c5', 'c6', 'c9'] },
    { id: 'E', x: 545, y: 510, clearings: ['c6', 'c7', 'c11', 'c10'] },
    { id: 'F', x: 858, y: 455, clearings: ['c7', 'c8', 'c12'] },
    { id: 'G', x: 272, y: 598, clearings: ['c6', 'c10', 'c9'] },
    { id: 'H', x: 830, y: 564, clearings: ['c7', 'c12', 'c11'] },
  ].map((f) => ({ ...f, ring: f.clearings })),
  inner: ['c6', 'c7'],
  opposites: [
    ['c1', 'c12'],
    ['c4', 'c9'],
  ],
};
