import { type LandmarkId, MAPS, mapFor } from '@root/engine';
import { expect, test } from 'vitest';
import {
  CLEARING,
  distanceToClearing,
  distanceToShield,
  forestGround,
  isInside,
  LABEL_HEIGHT,
  layoutFor,
  type Point,
  SIGN,
  signSpot,
} from './boardGeometry.ts';
import { CAMP_FIGURE, campRoom, pawnSpots } from './campRoom.ts';
import { landmarkSpots } from './landmarkSpots.ts';

/** With the Ferry and the Tower on them, and the Marsh under water. */
const BOARDS = MAPS.map(({ id }) =>
  mapFor(id, { suits: {}, flooded: id === 'marsh' ? ['c7', 'c3', 'c5'] : [] }),
);

test.each(BOARDS)('camps on the $name map are clear of clearings, shields, signs and landmarks', (map) => {
  const layout = layoutFor(map, false);
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const signs = map.bends ? [] : (map.closed ?? []).map(([a, b]) => signSpot(layout.at(a), layout.at(b)));
  const landmarks = landmarkSpots(map, layout);
  const roomAt = (p: Point) =>
    Math.min(
      ...clearings.flatMap((c) => [distanceToClearing(p, c), distanceToShield(p, c)]),
      ...signs.map((s) => Math.hypot(p.x - s.x, p.y - s.y) - SIGN),
      ...landmarks.map((t) =>
        Math.max(Math.abs(p.x - t.x) - t.width / 2, Math.abs(p.y - t.y) - t.height / 2),
      ),
    );
  for (const forest of map.forests)
    for (const figures of [1, 2, 3]) {
      const { x, y, spots } = campRoom(map, layout, forest.id, { figures, tokens: [], pawns: 0 });
      const at = layout.forest(forest);
      for (const spot of spots)
        expect
          .soft(roomAt({ x: at.x + x + spot.x, y: at.y + y + spot.y }), `${figures} in ${forest.id}`)
          .toBeGreaterThan(CAMP_FIGURE - 5.5);
    }
});

test.each(BOARDS)('a pawn beside relics on the $name map is in sight', (map) => {
  const layout = layoutFor(map, false);
  for (const forest of map.forests)
    for (const tokens of [[{ count: 1 }], [{ count: 1 }, { count: 1 }]]) {
      const at = layout.forest(forest);
      const [spot = at] = pawnSpots(map, layout, forest.id, { tokens, pawns: 1 });
      const p = { x: at.x + spot.x, y: at.y + spot.y };
      for (const c of map.clearings)
        expect
          .soft(distanceToClearing(p, layout.at(c.id)), `${tokens.length} in ${forest.id}`)
          .toBeGreaterThan(12);
    }
});

test.each(BOARDS)('a pawn beside relics has its feet in their forest on the $name map', (map) => {
  const layout = layoutFor(map, false);
  for (const forest of map.forests)
    for (const kinds of [1, 2, 3]) {
      const tokens = Array.from({ length: kinds }, () => ({ count: 1 }));
      const at = layout.forest(forest);
      const [spot = at] = pawnSpots(map, layout, forest.id, { tokens, pawns: 1 });
      const feet = { x: at.x + spot.x, y: at.y + spot.y + 20 };
      expect
        .soft(isInside(feet, forestGround(map, layout, forest.id)), `${kinds} in ${forest.id}`)
        .toBe(true);
    }
});

test.each(BOARDS)('two pawns in one forest can be told apart on the $name map', (map) => {
  const layout = layoutFor(map, false);
  for (const forest of map.forests)
    for (const kinds of [0, 1, 2]) {
      const tokens = Array.from({ length: kinds }, () => ({ count: 1 }));
      const [a, b] = pawnSpots(map, layout, forest.id, { tokens, pawns: 2 });
      if (!a || !b) throw new Error('two pawns stand there');
      expect
        .soft(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${kinds} in ${forest.id}`)
        .toBeGreaterThanOrEqual(24);
    }
});

test('the Lost City leaves the signs of all three suits in sight, and others leave room for one more suit', () => {
  const placed = (id: LandmarkId) => {
    const map = mapFor('winter', { suits: {}, landmarks: [{ id, at: 'c6' }] });
    const layout = layoutFor(map, false);
    const [spot] = landmarkSpots(map, layout);
    if (!spot) throw new Error(`${id} isn't drawn`);
    const c = layout.at('c6');
    const top = c.y - CLEARING.height / 2;
    return { left: spot.x - spot.width / 2 - c.x, gap: top - spot.y - spot.height / 2 };
  };
  expect(placed('lostcity').gap).toBeGreaterThan(LABEL_HEIGHT / 2 - 5);
  for (const id of ['mousehold', 'foxburrow', 'rabbittown'] as const)
    expect(placed(id).left, id).toBeGreaterThanOrEqual(-6);
});

test('wherever the Ferry lies, it is beside its clearing and hides no building or piece there', () => {
  for (const { id, clearings } of MAPS)
    for (const { id: at } of clearings) {
      const map = mapFor(id, { suits: {}, ferry: at });
      const layout = layoutFor(map, false);
      const spot = landmarkSpots(map, layout).find((l) => l.id === 'ferry');
      if (!spot) continue;
      const c = layout.at(at);
      const [dx, dy] = [Math.abs(spot.x - c.x), Math.abs(spot.y - c.y)];
      const overlap = Math.min(
        (CLEARING.width + spot.width) / 2 - dx,
        (CLEARING.height + spot.height) / 2 - dy,
      );
      expect.soft(overlap, `${id} ${at}`).toBeLessThan(26);
      expect.soft(overlap, `${id} ${at}`).toBeGreaterThan(-20);
    }
});
