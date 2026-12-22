import type { ClearingId, MapInfo } from '../core/types.ts';

const forest = (map: MapInfo, id: string) => {
  const f = map.forests.find((x) => x.id === id);
  if (!f) throw new Error(`unknown forest ${id}`);
  return f;
};

/** The paths that enclose a forest: those with both ends among its clearings. */
const edgesOf = (map: MapInfo, id: string) => {
  const { clearings } = forest(map, id);
  return map.paths.filter((path) => path.every((c) => clearings.includes(c)));
};

/** A forest's clearings in the order you pass them when walking around it. */
export function forestOutline(map: MapInfo, id: string): ClearingId[] {
  const edges = edgesOf(map, id);
  const outline = edges.length ? [...(edges.shift() as [ClearingId, ClearingId])] : [];
  while (edges.length > 1) {
    const last = outline.at(-1);
    const i = edges.findIndex((e) => e.some((c) => c === last));
    const next = edges.splice(i, 1)[0]?.find((c) => c !== last);
    if (i < 0 || !next) throw new Error(`the paths around forest ${id} have a gap`);
    outline.push(next);
  }
  return outline;
}

/** Law 2.4.1: the forests with exactly one path between them and this one. */
export function adjacentForests(map: MapInfo, id: string): string[] {
  const edges = edgesOf(map, id);
  return map.forests
    .map((f) => f.id)
    .filter((x) => x !== id && edgesOf(map, x).some((e) => edges.includes(e)));
}
