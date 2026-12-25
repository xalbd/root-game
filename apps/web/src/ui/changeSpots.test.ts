import { type ClearingId, getMap, type PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { CLEARING, layoutFor } from './boardGeometry.ts';
import { type Box, changeSpot, changeSpots, toKeepInSight } from './changeSpots.ts';
import { pilesOnMap } from './scorePiles.ts';

const meet = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

const maps = ['autumn', 'winter', 'lake', 'mountain', 'marsh', 'gorge'] as const;
const counts = [1, 2, 3, 4, 5, 6];

test.each(maps.flatMap((map) => counts.map((n) => [map, n] as const)))(
  'on the %s map, labels of %i changes cover no name, shield or army of another clearing',
  (name, n) => {
    const map = getMap(name);
    const layout = layoutFor(map, false);
    const view = {
      targetScore: 30,
      seats: [],
      pawns: {},
      clearings: map.clearings.map(({ id }) => ({ id, ruler: 0, warriors: { 0: 3 } })),
      ownClearings: [{ id: 'burrow' }],
    } as unknown as PlayerView;
    const keep = toKeepInSight(view, layout);
    for (const { id } of map.clearings) {
      const spot = changeSpots(new Map([[id, Array(n).fill(0)]]), view, layout).get(id);
      if (!spot) continue;
      const over = keep.filter((box) => box.id !== id && meet(box, spot)).map((box) => box.id);
      expect(over, id).toEqual([]);
      expect(spot.right).toBeLessThanOrEqual(layout.width);
      expect(spot.bottom).toBeLessThanOrEqual(layout.height);
      const { x } = layout.at(id);
      expect(
        Math.min(spot.right, x + CLEARING.width / 2) - Math.max(spot.left, x - CLEARING.width / 2),
      ).toBeGreaterThan(30);
    }
    const all = new Map(map.clearings.map(({ id }): [ClearingId, number[]] => [id, Array(n).fill(0)]));
    const spots = [...changeSpots(all, view, layout).values()];
    expect(spots.filter((a, i) => spots.slice(i + 1).some((b) => meet(a, b)))).toEqual([]);
  },
);

test.each(maps)(
  'on the %s map, labels keep clear of piled score markers without leaving their clearing',
  (name) => {
    const map = getMap(name);
    const layout = layoutFor(map, false);
    for (let score = 0; score <= 30; score++) {
      const seat = { score, victory: { type: 'points' } };
      const view = {
        targetScore: 30,
        seats: [seat, seat],
        pawns: {},
        clearings: [...map.clearings, { id: 'burrow' }].map(({ id }) => ({
          id,
          ruler: 0,
          warriors: { 0: 3 },
        })),
      } as unknown as PlayerView;
      const [pile] = pilesOnMap(view, layout);
      for (const n of counts) {
        const all = new Map(map.clearings.map(({ id }): [ClearingId, number[]] => [id, Array(n).fill(0)]));
        const spots = [...changeSpots(all, view, layout)];
        for (const [id, spot] of spots) {
          const what = `${id}, ${n} changes, ${score} points`;
          expect(pile && meet({ ...pile, bottom: layout.height }, spot), what).toBe(false);
          expect(Math.abs((spot.left + spot.right) / 2 - layout.at(id).x), what).toBeLessThan(
            CLEARING.width / 2,
          );
          expect(
            spots.filter(([other, box]) => other !== id && meet(box, spot)),
            what,
          ).toEqual([]);
        }
      }
    }
  },
);

test('a label moves aside for piled score markers, by as little as possible', () => {
  const board = { width: 1240, height: 860 };
  const at = { x: 293, y: 740 };
  const usual = changeSpot(at, 2, [], board);
  expect(usual.left).toBe(200);
  const pile = { left: 180, right: 230, top: 800, bottom: 860 };
  expect(changeSpot(at, 2, [pile], board).left).toBe(232);
  expect(changeSpot(at, 2, [{ ...pile, left: 400, right: 450 }], board)).toEqual(usual);
});
