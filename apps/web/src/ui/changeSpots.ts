import type { ClearingId, PlayerView } from '@root/engine';
import { CLEARING, LABEL_HEIGHT, type Layout, OFF_MAP, pawnsAt, ROWS, RULER } from './boardGeometry.ts';
import { pilesOnMap } from './scorePiles.ts';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Each change: how many, and of what. */
export const CHANGE = { width: 56, height: 26 };
/** How far a label may go sideways and still belong to its clearing. Its middle stays on it as well. */
const REACH = CLEARING.width / 3;
/** What a row more, or a place higher on its own clearing, is worth in steps to the side. */
const EXTRA = 30;

const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** What says the most about a clearing: its suit and number, who rules it, and the armies. All of one beside the map. */
export function toKeepInSight(view: PlayerView, layout: Layout): (Box & { id: ClearingId })[] {
  const beside = (view.ownClearings ?? []).map(({ id }) => {
    const { x, y } = layout.at(id);
    const [side, half] = [OFF_MAP.width / 2, OFF_MAP.height / 2];
    return { id, left: x - side, right: x + side, top: y - half, bottom: y + half };
  });
  const onMap = view.clearings.flatMap(({ id, ruler, warriors }) => {
    const { x, y } = layout.at(id);
    const [left, top] = [x - CLEARING.width / 2, y - CLEARING.height / 2];
    const boxes = [
      { left, right: left + LABEL_HEIGHT * 2, top: top - LABEL_HEIGHT / 2, bottom: top + LABEL_HEIGHT / 2 },
    ];
    if (ruler !== null && ruler !== undefined) {
      const [middle, height] = [x + RULER.x, y + RULER.y];
      boxes.push({
        left: middle - RULER.width / 2,
        right: middle + RULER.width / 2,
        top: height - RULER.height / 2,
        bottom: height + RULER.height / 2,
      });
    }
    if (Object.values(warriors ?? {}).some((n) => n > 0) || pawnsAt(view, id).length > 0) {
      const row = y + ROWS.warriors;
      boxes.push({ left: left + 15, right: left + CLEARING.width - 15, top: row - 25, bottom: row + 25 });
    }
    return boxes.map((box) => ({ ...box, id }));
  });
  return [...onMap, ...beside];
}

/** Where the label with this many changes goes: on the lower edge of its clearing, or as near as nothing is covered. */
export function changeSpot(
  at: { x: number; y: number },
  count: number,
  covered: Box[],
  board: { width: number; height: number },
): Box & { perRow: number } {
  const start = at.x - CLEARING.width / 2;
  const edge = at.y + CLEARING.height / 2 - 10;
  const usual = count > 4 ? 2 : 1;
  const spots = [1, 2, 3]
    .filter((rows) => rows >= usual && rows <= count)
    .flatMap((rows) => {
      const perRow = Math.ceil(count / rows);
      const [width, height] = [perRow * CHANGE.width + 4, rows * CHANGE.height + 2];
      const low = Math.min(edge, board.height - height - 3);
      const end = board.width - 2 - width;
      const lefts = [start, ...covered.flatMap((c) => [c.right + 2, c.left - width - 2])]
        .map((left) => Math.max(0, Math.min(left, end)))
        .filter(
          (left) =>
            left === Math.min(start, end) ||
            (Math.abs(left - start) <= REACH && Math.abs(left + width / 2 - at.x) <= CLEARING.width / 2 - 10),
        );
      return [0, 1, 2].flatMap((up) =>
        lefts.map((left) => {
          const top = low - up * CHANGE.height;
          const box = { left, top, right: left + width, bottom: top + height };
          const hidden = covered.reduce((sum, c) => sum + shared(box, c), 0);
          const cost = hidden + Math.abs(left - start) + (rows - usual + up) * EXTRA;
          return { ...box, perRow, cost };
        }),
      );
    });
  const { cost: _, ...best } = spots.reduce((a, b) => (b.cost < a.cost ? b : a));
  return best;
}

/** A place for every label of changes, none over another. A clearing beside the map has none: its number says enough. */
export function changeSpots(
  changes: ReadonlyMap<ClearingId, readonly unknown[]>,
  view: PlayerView,
  layout: Layout,
): Map<ClearingId, Box & { perRow: number }> {
  const piles = pilesOnMap(view, layout).map((pile) => ({ ...pile, bottom: layout.height }));
  const keep = toKeepInSight(view, layout);
  const spots = new Map<ClearingId, Box & { perRow: number }>();
  for (const [id, { length }] of changes) {
    if (!layout.isOnMap(id) || !length) continue;
    const covered = [...piles, ...keep.filter((box) => box.id !== id), ...spots.values()];
    spots.set(id, changeSpot(layout.at(id), length, covered, layout));
  }
  return spots;
}
