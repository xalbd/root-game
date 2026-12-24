import type { MapInfo } from '../core/types.ts';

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

/** A forest's clearings, and `bends` of the map, in the order you pass them when walking around it. */
export function forestOutline(map: MapInfo, id: string): string[] {
  const { ring } = forest(map, id);
  if (ring) return ring;
  const edges = edgesOf(map, id);
  const outline = edges.length ? [...(edges.shift() as [string, string])] : [];
  while (edges.length > 1) {
    const last = outline.at(-1);
    const i = edges.findIndex((e) => e.some((c) => c === last));
    const next = edges.splice(i, 1)[0]?.find((c) => c !== last);
    if (i < 0 || !next) throw new Error(`the paths around forest ${id} have a gap`);
    outline.push(next);
  }
  return outline;
}

const sidesOf = (map: MapInfo, id: string): string[] => {
  const outline = forestOutline(map, id);
  return outline.map((a, i) => [a, outline[(i + 1) % outline.length]].sort().join('-'));
};

/** Law 2.4.1: the forests with exactly one path between them and this one, or a clearing by the lake (25.3.4). */
export function adjacentForests(map: MapInfo, id: string): string[] {
  const sides = sidesOf(map, id);
  const shore = shoreOf(map, id);
  return map.forests
    .map((f) => f.id)
    .filter(
      (x) =>
        x !== id &&
        (sidesOf(map, x).some((side) => sides.includes(side)) ||
          shoreOf(map, x).some((at) => shore.includes(at))),
    );
}
/** The two clearings by the lake where a forest meets it, or nothing if it doesn't. */
function shoreOf({ coast = [], forests }: MapInfo, id: string): string[] {
  const ends = forests.find((f) => f.id === id)?.clearings.filter((at) => coast.includes(at)) ?? [];
  return ends.length > 1 ? ends : [];
}
