import type { MapInfo } from '../core/types.ts';

/*
 * The Autumn map. Clearings, slots, ruins, paths, rivers and forests are transcribed from haunt-roll-fail
 * (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License), root/maps.scala. Suits are those printed on the map.
 * docs/check shows the same facts for comparing with a physical copy, and a test keeps the two in step.
 *
 * Positions are our own: spread out to fill a landscape screen, but with everything on the same side of everything
 * else as on the printed map.
 */
export const autumn: MapInfo = {
  id: 'autumn',
  name: 'Autumn',
  clearings: [
    { id: 'c1', suit: 'fox', x: 95, y: 105, slots: 1, ruin: false },
    { id: 'c2', suit: 'rabbit', x: 610, y: 90, slots: 2, ruin: false },
    { id: 'c3', suit: 'mouse', x: 985, y: 165, slots: 2, ruin: false },
    { id: 'c4', suit: 'rabbit', x: 400, y: 240, slots: 2, ruin: true },
    { id: 'c5', suit: 'mouse', x: 92, y: 365, slots: 2, ruin: false },
    { id: 'c6', suit: 'fox', x: 395, y: 425, slots: 2, ruin: true },
    { id: 'c7', suit: 'mouse', x: 692, y: 345, slots: 3, ruin: true },
    { id: 'c8', suit: 'fox', x: 988, y: 405, slots: 2, ruin: true },
    { id: 'c9', suit: 'rabbit', x: 95, y: 630, slots: 1, ruin: false },
    { id: 'c10', suit: 'fox', x: 390, y: 660, slots: 2, ruin: false },
    { id: 'c11', suit: 'mouse', x: 690, y: 590, slots: 2, ruin: false },
    { id: 'c12', suit: 'rabbit', x: 985, y: 645, slots: 1, ruin: false },
  ],
  paths: [
    ['c1', 'c2'],
    ['c1', 'c4'],
    ['c1', 'c5'],
    ['c2', 'c3'],
    ['c3', 'c4'],
    ['c3', 'c8'],
    ['c4', 'c6'],
    ['c5', 'c6'],
    ['c5', 'c9'],
    ['c6', 'c7'],
    ['c6', 'c9'],
    ['c6', 'c11'],
    ['c7', 'c8'],
    ['c7', 'c12'],
    ['c8', 'c12'],
    ['c9', 'c10'],
    ['c10', 'c11'],
    ['c11', 'c12'],
  ],
  rivers: [
    ['c2', 'c4'],
    ['c4', 'c7'],
    ['c7', 'c11'],
    ['c11', 'c9'],
  ],
  forests: [
    { id: 'A', x: 295, y: 140, clearings: ['c1', 'c2', 'c3', 'c4'] },
    { id: 'B', x: 185, y: 210, clearings: ['c1', 'c4', 'c5', 'c6'] },
    { id: 'C', x: 850, y: 250, clearings: ['c3', 'c4', 'c6', 'c7', 'c8'] },
    { id: 'D', x: 190, y: 490, clearings: ['c5', 'c6', 'c9'] },
    { id: 'E', x: 600, y: 475, clearings: ['c6', 'c7', 'c11', 'c12'] },
    { id: 'F', x: 915, y: 500, clearings: ['c7', 'c8', 'c12'] },
    { id: 'G', x: 330, y: 515, clearings: ['c6', 'c9', 'c10', 'c11'] },
  ],
  opposites: [
    ['c1', 'c12'],
    ['c3', 'c9'],
  ],
};
