import type { MapInfo } from '../../core/types.ts';

/*
 * The Lake map (Law 25.3). Slots, ruins, paths, shore and forests are transcribed from haunt-roll-fail (MIT License),
 * root/maps.scala. Suits are those that Leder suggests in Learning to Play. Positions are our own.
 */
const COAST = ['c5', 'c7', 'c10', 'c12'];

export const lake: MapInfo = {
  id: 'lake',
  name: 'Lake',
  dealsSuits: true,
  clearings: [
    { id: 'c1', suit: 'mouse', x: 455, y: 95, slots: 1, ruin: false },
    { id: 'c2', suit: 'fox', x: 735, y: 160, slots: 2, ruin: false },
    { id: 'c3', suit: 'fox', x: 95, y: 205, slots: 1, ruin: false },
    { id: 'c4', suit: 'rabbit', x: 988, y: 235, slots: 1, ruin: false },
    { id: 'c5', suit: 'mouse', x: 345, y: 340, slots: 3, ruin: true },
    { id: 'c6', suit: 'rabbit', x: 95, y: 430, slots: 1, ruin: false },
    { id: 'c7', suit: 'rabbit', x: 705, y: 385, slots: 3, ruin: true },
    { id: 'c8', suit: 'mouse', x: 985, y: 445, slots: 3, ruin: true },
    { id: 'c9', suit: 'mouse', x: 95, y: 660, slots: 1, ruin: false },
    { id: 'c10', suit: 'rabbit', x: 335, y: 560, slots: 3, ruin: true },
    { id: 'c11', suit: 'fox', x: 555, y: 690, slots: 1, ruin: false },
    { id: 'c12', suit: 'fox', x: 985, y: 665, slots: 2, ruin: false },
  ],
  paths: [
    ['c1', 'c2'],
    ['c1', 'c3'],
    ['c1', 'c5'],
    ['c1', 'c7'],
    ['c2', 'c4'],
    ['c2', 'c7'],
    ['c3', 'c5'],
    ['c3', 'c6'],
    ['c4', 'c8'],
    ['c5', 'c6'],
    ['c6', 'c9'],
    ['c7', 'c8'],
    ['c8', 'c12'],
    ['c9', 'c10'],
    ['c9', 'c11'],
    ['c10', 'c11'],
    ['c11', 'c12'],
  ],
  // The lake counts as rivers between each of them (25.3.2).
  rivers: COAST.flatMap((a, i) => COAST.slice(i + 1).map((b): [string, string] => [a, b])),
  forests: [
    { id: 'A', x: 290, y: 212, clearings: ['c1', 'c5', 'c3'] },
    { id: 'B', x: 600, y: 220, clearings: ['c1', 'c2', 'c7'] },
    { id: 'C', x: 850, y: 300, clearings: ['c2', 'c4', 'c8', 'c7'] },
    { id: 'D', x: 180, y: 322, clearings: ['c3', 'c5', 'c6'] },
    { id: 'E', x: 500, y: 270, clearings: ['c1', 'c7', 'c5'] },
    { id: 'F', x: 220, y: 480, clearings: ['c5', 'c10', 'c9', 'c6'] },
    { id: 'G', x: 862, y: 475, clearings: ['c7', 'c8', 'c12'] },
    { id: 'H', x: 330, y: 662, clearings: ['c9', 'c10', 'c11'] },
    { id: 'I', x: 692, y: 652, clearings: ['c10', 'c12', 'c11'] },
  ].map((f) => ({ ...f, ring: f.clearings })),
  inner: ['c5', 'c7', 'c10'],
  opposites: [
    ['c3', 'c12'],
    ['c4', 'c9'],
  ],
  coast: COAST,
  ferry: 'c12',
};
