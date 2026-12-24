import { MAPS } from '@root/engine';
import { expect, test } from 'vitest';
import {
  distanceToClearing,
  distanceToShield,
  layoutFor,
  type Point,
  SIGN,
  signSpot,
  TOWER,
  towerSpot,
} from './boardGeometry.ts';
import { CAMP_FIGURE, campRoom, pawnSpot } from './campRoom.ts';

test.each(MAPS)('camps on the $name map are clear of clearings, shields, signs and the Tower', (map) => {
  const layout = layoutFor(map, false);
  const clearings = map.clearings.map((c) => layout.at(c.id));
  const signs = map.bends ? [] : (map.closed ?? []).map(([a, b]) => signSpot(layout.at(a), layout.at(b)));
  const towers = map.tower ? [towerSpot(layout.at(map.tower))] : [];
  const roomAt = (p: Point) =>
    Math.min(
      ...clearings.flatMap((c) => [distanceToClearing(p, c), distanceToShield(p, c)]),
      ...signs.map((s) => Math.hypot(p.x - s.x, p.y - s.y) - SIGN),
      ...towers.map((t) =>
        Math.max(Math.abs(p.x - t.x) - TOWER.width / 2, Math.abs(p.y - t.y) - TOWER.height / 2),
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

test.each(MAPS)('a pawn beside relics on the $name map is in sight', (map) => {
  const layout = layoutFor(map, false);
  for (const forest of map.forests)
    for (const tokens of [[{ count: 1 }], [{ count: 1 }, { count: 1 }]]) {
      const [at, spot] = [layout.forest(forest), pawnSpot(map, layout, forest.id, { tokens, pawns: 1 })];
      const p = { x: at.x + spot.x, y: at.y + spot.y };
      for (const c of map.clearings)
        expect
          .soft(distanceToClearing(p, layout.at(c.id)), `${tokens.length} in ${forest.id}`)
          .toBeGreaterThan(12);
    }
});
