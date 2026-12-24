import type { ClearingId, MapInfo } from '../../core/types.ts';

/*
 * The Marsh map (Law 25.5), read off Leder's pictures of it: the setup in Homeland's Learning to Play, page 17, and the
 * playmat. All fifteen clearings are listed, of which three get flooded with up to four players. Suits are those of
 * that page, and of the landmarks on it. Positions are our own.
 */
export const marsh: MapInfo = {
  id: 'marsh',
  name: 'Marsh',
  dealsSuits: true,
  clearings: [
    { id: 'c1', suit: 'mouse', x: 95, y: 105, slots: 1, ruin: false },
    { id: 'c2', suit: 'fox', x: 620, y: 92, slots: 1, ruin: false },
    { id: 'c3', suit: 'mouse', x: 850, y: 135, slots: 2, ruin: false },
    { id: 'c4', suit: 'rabbit', x: 1110, y: 190, slots: 2, ruin: false },
    { id: 'c5', suit: 'rabbit', x: 335, y: 270, slots: 1, ruin: false },
    { id: 'c6', suit: 'fox', x: 625, y: 335, slots: 3, ruin: true },
    { id: 'c7', suit: 'mouse', x: 885, y: 385, slots: 2, ruin: false },
    { id: 'c8', suit: 'rabbit', x: 95, y: 425, slots: 1, ruin: false },
    { id: 'c9', suit: 'mouse', x: 425, y: 490, slots: 3, ruin: true },
    { id: 'c10', suit: 'fox', x: 760, y: 580, slots: 2, ruin: false },
    { id: 'c11', suit: 'rabbit', x: 1110, y: 495, slots: 1, ruin: false },
    { id: 'c12', suit: 'rabbit', x: 335, y: 705, slots: 2, ruin: false },
    { id: 'c13', suit: 'fox', x: 95, y: 725, slots: 2, ruin: false },
    { id: 'c14', suit: 'mouse', x: 555, y: 755, slots: 2, ruin: false },
    { id: 'c15', suit: 'fox', x: 1000, y: 755, slots: 1, ruin: false },
  ],
  paths: [
    ['c1', 'c2'],
    ['c1', 'c5'],
    ['c1', 'c8'],
    ['c2', 'c3'],
    ['c2', 'c6'],
    ['c3', 'c4'],
    ['c4', 'c7'],
    ['c4', 'c11'],
    ['c5', 'c6'],
    ['c5', 'c9'],
    ['c6', 'c7'],
    ['c7', 'c10'],
    ['c8', 'c9'],
    ['c8', 'c13'],
    ['c9', 'c10'],
    ['c9', 'c12'],
    ['c10', 'c15'],
    ['c11', 'c15'],
    ['c12', 'c13'],
    ['c12', 'c14'],
    ['c14', 'c15'],
  ],
  rivers: [
    ['c3', 'c6'],
    ['c6', 'c9'],
    ['c9', 'c13'],
    ['c9', 'c14'],
  ],
  forests: [
    { id: 'A', x: 470, y: 205, clearings: ['c1', 'c2', 'c6', 'c5'] },
    { id: 'B', x: 760, y: 255, clearings: ['c2', 'c3', 'c4', 'c7', 'c6'] },
    { id: 'C', x: 230, y: 385, clearings: ['c1', 'c5', 'c9', 'c8'] },
    { id: 'D', x: 640, y: 480, clearings: ['c5', 'c6', 'c7', 'c10', 'c9'] },
    { id: 'E', x: 960, y: 590, clearings: ['c4', 'c11', 'c15', 'c10', 'c7'] },
    { id: 'F', x: 220, y: 595, clearings: ['c8', 'c9', 'c12', 'c13'] },
    { id: 'G', x: 540, y: 620, clearings: ['c9', 'c10', 'c15', 'c14', 'c12'] },
  ].map((f) => ({ ...f, ring: f.clearings })),
  inner: ['c5', 'c6', 'c7', 'c9', 'c10'],
  opposites: [
    ['c1', 'c15'],
    ['c4', 'c13'],
  ],
};

/** Law 25.5.1.1: one clearing of each color is flooded. The brown marker has a path between only two of the three. */
export const FLOODS: { choices: [ClearingId, ClearingId]; drowns: Record<ClearingId, ClearingId> }[] = [
  { choices: ['c7', 'c10'], drowns: {} },
  { choices: ['c3', 'c14'], drowns: {} },
  { choices: ['c5', 'c8'], drowns: { c5: 'c6', c8: 'c9' } },
];
/** The numbers beside an "R". The two lowest that can be seen get a ruin, besides the slots without a number. */
export const RUIN_NUMBERS: ClearingId[] = ['c7', 'c10', 'c3', 'c14'];
