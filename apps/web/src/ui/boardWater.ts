import type { MapInfo } from '@root/engine';
import type { Layout } from './boardGeometry.ts';
import { beside, type Point, smooth } from './curves.ts';

/* Rivers and lakes of each map, in map coordinates. They go on around the board, for a screen of another shape. */

/** From one end to the other: clearings, `bends` of the map, and points between those. */
type Course = (string | Point)[];
const COURSES: Record<string, Course[]> = {
  autumn: [
    [
      { x: 750, y: -735 },
      { x: 670, y: -55 },
      'c2',
      'c4',
      'c7',
      'c11',
      { x: 390, y: 528 }, // not behind clearing 10
      'c9',
      { x: -57, y: 680 },
      { x: -740, y: 820 },
    ],
  ],
  winter: [
    [
      { x: -740, y: 330 },
      { x: -57, y: 345 },
      'c5',
      'c6',
      'c7',
      'c8',
      { x: 1140, y: 440 },
      { x: 1830, y: 400 },
    ],
  ],
  mountain: [
    [
      { x: 1500, y: -720 },
      { x: 1100, y: 10 },
      'c3',
      'c5',
      { x: 400, y: 360 },
      { x: 300, y: 400 },
      { x: 225, y: 500 },
      'c10',
      { x: -60, y: 760 },
      { x: -740, y: 1000 },
    ],
  ],
  gorge: [
    [
      { x: -740, y: 330 },
      { x: -60, y: 335 },
      'c5',
      { x: 285, y: 262 },
      'c4',
      { x: 640, y: 208 },
      { x: 830, y: 206 },
      'c3',
      { x: 1140, y: 110 },
      { x: 1830, y: 60 },
    ],
    ['c4', 'dam', { x: 405, y: 430 }, 'c11', { x: 390, y: 860 }, { x: 330, y: 1500 }],
  ],
  marsh: [
    [
      { x: 1100, y: -720 },
      { x: 930, y: -40 },
      'c3',
      'c6',
      'c9',
      { x: 270, y: 560 },
      { x: 205, y: 598 },
      'c13',
      { x: -60, y: 800 },
      { x: -740, y: 960 },
    ],
    ['c9', { x: 500, y: 610 }, 'c14', { x: 600, y: 900 }, { x: 760, y: 1500 }],
  ],
};

/** How far it swings to each side of its course, and after how long it does so again. */
const WINDING = { by: 8, every: 150 };

/** The rivers as lines of closely spaced points. */
export const riverCourses = (map: MapInfo, layout: Layout): Point[][] =>
  (COURSES[map.id] ?? []).map((course) =>
    beside(
      smooth(course.map((x) => (typeof x === 'string' ? layout.at(x) : layout.place(x)))),
      (along) => WINDING.by * Math.sin((along / WINDING.every) * 2 * Math.PI),
    ),
  );

/** The shore of still water, all around it. */
const LAKES: Record<string, Point[]> = {
  // The lower left corner of the printed map, from a bay between two clearings at the left edge to another at the lower
  // one. It goes on around the board.
  autumn: [
    { x: -174, y: 412 },
    { x: -30, y: 452 },
    { x: 18, y: 466 },
    { x: 46, y: 498 },
    { x: 40, y: 535 },
    { x: 14, y: 566 },
    { x: 60, y: 610 },
    { x: 110, y: 690 },
    { x: 180, y: 706 },
    { x: 222, y: 690 },
    { x: 256, y: 704 },
    { x: 270, y: 735 },
    { x: 310, y: 900 },
    { x: 390, y: 1470 },
    { x: -740, y: 1470 },
    { x: -740, y: 330 },
  ],
  // Between its four clearings, which it reaches a little way behind.
  lake: [
    { x: 380, y: 390 },
    { x: 452, y: 338 },
    { x: 522, y: 322 },
    { x: 585, y: 346 },
    { x: 640, y: 410 },
    { x: 700, y: 452 },
    { x: 766, y: 490 },
    { x: 838, y: 540 },
    { x: 918, y: 596 },
    { x: 960, y: 660 },
    { x: 890, y: 652 },
    { x: 800, y: 606 },
    { x: 690, y: 588 },
    { x: 600, y: 580 },
    { x: 510, y: 578 },
    { x: 415, y: 562 },
    { x: 345, y: 500 },
    { x: 322, y: 440 },
  ],
};
/** Where the Ferry lies on the Lake, beside each clearing. On other maps it lies like any landmark. */
const LANDINGS: Record<string, Point> = {
  c5: { x: 476, y: 388 },
  c7: { x: 574, y: 412 },
  c10: { x: 468, y: 538 },
  c12: { x: 846, y: 590 },
};
export const landing = (map: MapInfo, id: string, layout: Layout): Point | undefined =>
  map.id === 'lake' && LANDINGS[id] ? layout.place(LANDINGS[id]) : undefined;

/** Its shore with bays, or nothing on a map without still water. */
export function lakePoints(map: MapInfo, layout: Layout): Point[] {
  const shore = LAKES[map.id]?.map(layout.place);
  return shore ? smooth([...shore, shore[0] as Point]) : [];
}
