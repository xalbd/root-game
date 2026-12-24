import type { ClearingId, LandmarkId, MapInfo, Suit, Terrain } from '../core/types.ts';
import { getMap } from './index.ts';
import { getLandmark } from './landmarks.ts';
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

/** Printed on some maps as well. The Ferry moves, so where these are isn't in the list of the others. */
const landmarksOn = ({ landmarks = [], ferry, tower }: Pick<MapInfo, 'landmarks' | 'ferry' | 'tower'>) => [
  ...landmarks,
  ...(ferry ? [{ id: 'ferry', at: ferry }] : []),
  ...(tower ? [{ id: 'tower', at: tower }] : []),
];

function withMarkers(printed: MapInfo, terrain: Terrain): MapInfo {
  const { suits, flooded = [], opened = [], landmarks = [] } = terrain;
  const { ferry: ownFerry, tower: ownTower, ...bare } = printed;
  const ferry = terrain.ferry === undefined ? ownFerry : terrain.ferry;
  const tower = terrain.tower === undefined ? ownTower : terrain.tower;
  const isOpen = (path: Path) => opened.includes(pathKey(path));
  const closed = printed.closed?.filter((path) => !isOpen(path));
  const map: MapInfo = {
    ...bare,
    clearings: printed.clearings.map((c) => {
      const here = landmarks.filter((x) => x.at === c.id).map((x) => getLandmark(x.id));
      const adds = here.flatMap((x) => x.suits ?? []);
      const slots = here.reduce((n, x) => n + (x.slots ?? 0), c.slots);
      return { ...c, suit: suits[c.id] ?? c.suit, slots, ...(adds.length > 0 && { adds }) };
    }),
    paths: [...printed.paths, ...(printed.closed ?? []).filter(isOpen)],
    ...(closed && { closed }),
    ...(ferry && { ferry }),
    ...(tower && { tower }),
  };
  const all = landmarksOn({ landmarks, ...(ferry && { ferry }), ...(tower && { tower }) });
  if (all.length > 0) map.landmarks = all;
  return printed.id === marsh.id ? flood(map, flooded) : map;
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

/** From this many players on, landmarks lie where the Marsh would be flooded (Law 25.5.1.2). */
const CROWD = 5;
const MARSH_LANDMARKS: { id: LandmarkId; suit: Suit }[] = [
  { id: 'mousehold', suit: 'mouse' },
  { id: 'foxburrow', suit: 'fox' },
  { id: 'rabbittown', suit: 'rabbit' },
];
/** What is dealt or placed on the map before a game (Law 19.1, 25). Undefined for a map with nothing to place. */
export function dealTerrain(
  map: MapInfo,
  players: number,
  shuffle: <T>(list: T[]) => T[],
): Terrain | undefined {
  if (!map.dealsSuits) return undefined;
  const special = map.id === marsh.id ? FLOODS.map(({ choices }) => shuffle([...choices])[0] as string) : [];
  const flooded = players < CROWD ? special : [];
  const landmarks = flooded === special ? [] : shuffle(MARSH_LANDMARKS).slice(0, special.length);
  const places = map.clearings.map((c) => c.id).filter((id) => !special.includes(id));
  const markers = shuffle(SUITS.flatMap((suit) => Array<Suit>(places.length / SUITS.length).fill(suit)));
  return {
    suits: Object.fromEntries([
      ...places.map((id, i) => [id, markers[i] as Suit]),
      ...landmarks.map(({ suit }, i) => [special[i], suit]),
    ]),
    ...(landmarks.length > 0 && {
      landmarks: landmarks.map(({ id }, i) => ({ id, at: special[i] as string })),
    }),
    ...(flooded.length > 0 && { flooded }),
    ...(map.ferry && { ferry: map.ferry }),
  };
}
const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
