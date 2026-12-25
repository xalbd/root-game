import type { Refused } from '../core/decisions.ts';
import type { Ctx, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { inClearing, placePieces } from '../rules/pieces.ts';
import { adjacentTo, canPlace, clearingsOf, edgeOf, warriorsAt } from '../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../rules/refusals.ts';

/* Where a faction starts in the advanced setup (Law 19.8.3), as its setup card says. */

export const isAdvanced = (g: Game): boolean => g.s.setup.advanced !== undefined;

const enemyHomelands = (g: Game, seat: Seat): ClearingId[] =>
  g.s.seats.flatMap((s, other) => (other === seat ? [] : (s.homelands ?? [])));

/** Steps along paths to the nearest enemy homeland. */
function distances(g: Game, seat: Seat): Map<ClearingId, number> {
  const steps = new Map(enemyHomelands(g, seat).map((at) => [at, 0]));
  // A map goes on while it is walked through, so this reaches every clearing.
  for (const [at, n] of steps)
    for (const next of adjacentTo(g, at)) if (!steps.has(next)) steps.set(next, n + 1);
  return steps;
}
export interface Wish {
  /** What is placed there. Everything has to have room (Law 19.8.3.1). */
  pieces: string[];
  /** How many clearings should lie between it and any enemy homeland. */
  between?: 1 | 2;
  /** On the map edge. */
  onEdge?: true;
}
/** The places that come closest to what the card asks for, from as far as it says to as near as it must (19.8.3.2). */
function byDistance(g: Game, seat: Seat, { pieces, between, onEdge }: Wish): ClearingId[][] {
  const far = distances(g, seat);
  const own = g.s.seats[seat]?.homelands ?? [];
  const open = clearingsOf(g).filter((at) => far.get(at) !== 0 && !own.includes(at));
  const fits = open.filter((at) => pieces.every((name) => canPlace(g, seat, name, at)));
  const edge = edgeOf(g);
  const onIt = onEdge ? fits.filter((at) => edge.includes(at)) : fits;
  // With no such place at all, as much as possible is done (Law 1.5.4).
  const places = [onIt, fits, open].find((x) => x.length > 0) ?? clearingsOf(g);
  return [2, 1, 0]
    .filter((n) => n <= (between ?? 0))
    .map((n) => places.filter((at) => (far.get(at) ?? Number.POSITIVE_INFINITY) > n));
}
export const homelandsFor = (g: Game, seat: Seat, wish: Wish): ClearingId[] =>
  byDistance(g, seat, wish).find((x) => x.length > 0) ?? [];

/** Why the other clearings won't do, for a choice of homeland shown with this piece. */
export function refusedHomelands(
  g: Game,
  seat: Seat,
  { pieces, onEdge }: Wish,
  offered: ClearingId[],
  {
    action = 'start',
    piece = 'warrior',
    otherwise = 'The other places are farther from enemy homelands.',
  } = {},
): Refused[] {
  const taken = enemyHomelands(g, seat);
  const own = g.s.seats[seat]?.homelands ?? [];
  const isOffEdge = (at: ClearingId) => onEdge && !edgeOf(g).includes(at);
  return refusedPlaces(g, action, piece, (at) => {
    if (offered.includes(at)) return null;
    if (own.includes(at)) return because('It is your homeland already.', '19.8.3.1');
    if (taken.includes(at)) return because('It is the homeland of an enemy.', '19.8.3.1');
    if (isOffEdge(at)) return because('It is not on the edge of the map.', '19.8.3');
    const blocked = pieces.map((name) => cannotPlace(g, seat, name, at)).find((x) => x !== null);
    return blocked ?? because(otherwise, '19.8.3.2');
  });
}

/** Two homelands side by side. Without room for both, each is placed as well as it can be (Law 19.8.3.3). */
export function pairFor(g: Game, seat: Seat, wish: Wish): ClearingId[] {
  const [first] = g.s.seats[seat]?.homelands ?? [];
  const tiers = byDistance(g, seat, wish);
  const nearest = tiers.at(-1) ?? [];
  if (first !== undefined) {
    const beside = adjacentTo(g, first);
    const found = [...tiers.map((x) => x.filter((at) => beside.includes(at))), ...tiers];
    return found.find((x) => x.length > 0) ?? [];
  }
  const withOneBeside = (from: ClearingId[], others: ClearingId[]) =>
    from.filter((at) => adjacentTo(g, at).some((x) => others.includes(x)));
  const both = withOneBeside(tiers[0] ?? [], tiers[0] ?? []);
  const found = [both, ...tiers.map((x) => withOneBeside(x, nearest)), ...tiers];
  return found.find((x) => x.length > 0) ?? [];
}

/** Homelands that hang together, chosen one at a time in any order. */
export function groupFor(g: Game, seat: Seat, size: number, wish: Wish): ClearingId[] {
  const chosen = g.s.seats[seat]?.homelands ?? [];
  const places = homelandsFor(g, seat, wish).filter((at) => !chosen.includes(at));
  const all = [...chosen, ...places];
  const hangTogether = (group: ClearingId[]): boolean => {
    const reached = new Set(group.slice(0, 1));
    for (const at of reached) for (const x of adjacentTo(g, at)) if (group.includes(x)) reached.add(x);
    return reached.size === group.length;
  };
  const canGrow = (group: ClearingId[]): boolean =>
    group.length === size
      ? hangTogether(group)
      : all.some((at) => !group.includes(at) && isNear(g, group, at) && canGrow([...group, at]));
  const good = places.filter((at) => canGrow([...chosen, at]));
  return good.length > 0 ? good : places;
}
/** Within two steps of any of them, which is as far apart as three that hang together can be. */
const isNear = (g: Game, group: ClearingId[], at: ClearingId): boolean =>
  group.some((x) => adjacentTo(g, x).some((y) => y === at || adjacentTo(g, y).includes(at)));

/** Enemy homelands next to this one. */
export const isBesideEnemy = (g: Game, seat: Seat, at: ClearingId): boolean =>
  enemyHomelands(g, seat).some((x) => adjacentTo(g, x).includes(at));

/**
 * Warriors spread over these clearings as evenly as possible, where nobody else's setup has put any of this seat's.
 * Places all that leave no choice, and returns the clearings that the next one can go to.
 */
export function spreadEvenly(c: Ctx, seat: Seat, places: ClearingId[], total: number): ClearingId[] {
  const open = places.filter((at) => canPlace(c, seat, 'warrior', at));
  for (;;) {
    const counts = open.map((at) => warriorsAt(c, at, seat));
    const left = total - counts.reduce((a, b) => a + b, 0);
    if (left <= 0 || open.length === 0) return [];
    const fewest = Math.min(...counts);
    const next = open.filter((_, i) => counts[i] === fewest);
    if (next.length > left) return next;
    for (const at of next) placePieces(c, seat, 'warrior', at);
  }
}

/** Asks where the next of those goes, and says whether it had to. `answer` places it. */
export function askToSpread(
  c: Ctx,
  seat: Seat,
  places: ClearingId[],
  total: number,
  { kind, prompt }: { kind: string; prompt: string },
): boolean {
  const options = spreadEvenly(c, seat, places, total);
  if (options.length === 0) return false;
  c.ask({
    seat,
    kind,
    lawRef: '19.8.3',
    prompt,
    options: options.map((at) => ({
      id: `spread:${at}`,
      action: 'spread',
      label: 'Place a warrior',
      subject: { type: 'warrior', seat },
      from: { at: 'supply', seat },
      to: inClearing(at),
    })),
    unavailable: [],
  });
  return true;
}
