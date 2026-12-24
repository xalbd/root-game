import type { ClearingId, MapInfo, Suit, Terrain } from '../core/types.ts';
import { getMap } from './index.ts';
import { FLOODS, marsh, RUIN_NUMBERS } from './maps/marsh.ts';

type Path = [string, string];
export const pathKey = ([a, b]: Path): string => `${a}-${b}`;

const known = new WeakMap<Terrain, MapInfo>();
/** A map with the markers that lie on it, so that nothing else has to know about them. */
export function mapFor(id: string, terrain: Terrain | undefined): MapInfo {
  const printed = getMap(id);
  if (!terrain) return printed;
  const map = known.get(terrain) ?? withMarkers(printed, terrain);
  known.set(terrain, map);
  return map;
}

function withMarkers(printed: MapInfo, { suits, flooded = [], opened = [], ferry }: Terrain): MapInfo {
  const isOpen = (path: Path) => opened.includes(pathKey(path));
  const closed = printed.closed?.filter((path) => !isOpen(path));
  const map: MapInfo = {
    ...printed,
    clearings: printed.clearings.map((c) => ({ ...c, suit: suits[c.id] ?? c.suit })),
    paths: [...printed.paths, ...(printed.closed ?? []).filter(isOpen)],
    ...(closed && { closed }),
    ...(ferry && { ferry }),
  };
  return flooded.length > 0 ? flood(map, flooded) : map;
}

/** Law 25.5.2: such a clearing is none any more, and what its paths still link is next to each other. */
function flood(map: MapInfo, flooded: ClearingId[]): MapInfo {
  const isDry = (id: string) => !flooded.includes(id);
  const drowned = FLOODS.flatMap(({ drowns }) =>
    Object.entries(drowns)
      .filter(([at]) => !isDry(at))
      .map((path): Path => path),
  );
  const isDrowned = (path: Path) => drowned.some((x) => x.every((end) => path.includes(end)));
  const lines = map.paths.filter((path) => !isDrowned(path));
  const linked = (id: string) => lines.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  // Two flooded clearings can lie side by side, so this goes on until it reaches dry land.
  const reach = (from: string, at: string, before: string[]): string[] =>
    isDry(at)
      ? [at]
      : linked(at).flatMap((next) =>
          next === from || before.includes(next) ? [] : reach(at, next, [...before, at]),
        );
  const order = map.clearings.map((c) => c.id);
  const paths = order
    .filter(isDry)
    .flatMap((a) =>
      [...new Set(linked(a).flatMap((next) => reach(a, next, [a])))]
        .filter((b) => order.indexOf(a) < order.indexOf(b))
        .map((b): Path => [a, b]),
    );
  const numbered = RUIN_NUMBERS.filter(isDry).slice(0, RUINS_WITH_NUMBERS);
  return {
    ...map,
    clearings: map.clearings
      .filter((c) => isDry(c.id))
      .map((c) => ({ ...c, ruin: c.ruin || numbered.includes(c.id) })),
    paths,
    rivers: map.rivers.filter((ends) => ends.every(isDry)),
    forests: map.forests.map((f) => ({ ...f, clearings: f.clearings.filter(isDry) })),
    inner: map.inner.filter(isDry),
    bends: Object.fromEntries(
      map.clearings.filter((c) => !isDry(c.id)).map(({ id, x, y }) => [id, { x, y }]),
    ),
    lines,
    closed: drowned,
  };
}
const RUINS_WITH_NUMBERS = 2;

/** What is dealt or placed on the map before a game (Law 19.1, 25). Undefined for a map with nothing to place. */
export function dealTerrain(map: MapInfo, shuffle: <T>(list: T[]) => T[]): Terrain | undefined {
  if (!map.dealsSuits) return undefined;
  const flooded = map.id === marsh.id ? FLOODS.map(({ choices }) => shuffle([...choices])[0] as string) : [];
  const places = map.clearings.map((c) => c.id).filter((id) => !flooded.includes(id));
  const markers = shuffle(SUITS.flatMap((suit) => Array<Suit>(places.length / SUITS.length).fill(suit)));
  return {
    suits: Object.fromEntries(places.map((id, i) => [id, markers[i] as Suit])),
    ...(flooded.length > 0 && { flooded }),
    ...(map.ferry && { ferry: map.ferry }),
  };
}
const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
