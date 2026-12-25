import type { Act, Progress, Step } from '../../core/automaton.ts';
import type { Game } from '../../core/module.ts';
import type { ClearingId, Location, Seat } from '../../core/types.ts';
import { inClearing, movePieces } from '../../rules/pieces.ts';
import {
  adjacentForests,
  clearingsAround,
  forestsAt,
  isScorched,
  pawnAt,
  stepsFrom,
  whatForbidsLeaving,
} from '../../rules/queries.ts';
import { byPriority } from './targets.ts';
import { exhaustItems, usableItems } from './vagabotItems.ts';

export const hereOf = (g: Game, seat: Seat): ClearingId | null => {
  const pawn = pawnAt(g, seat);
  return pawn?.at === 'clearing' ? pawn.clearing : null;
};

const nextTo = (g: Game, seat: Seat, place: Location): ClearingId[] =>
  byPriority(
    g,
    (place.at === 'forest' ? clearingsAround(g, place.forest) : stepsFrom(g, place.clearing, seat)).filter(
      (at) => !isScorched(g, at),
    ),
  );
/** Every clearing that he can get to, with the shortest way there. The first of several equal ones by priority. */
function ways(g: Game, seat: Seat): Map<ClearingId, ClearingId[]> {
  const pawn = pawnAt(g, seat);
  const found = new Map<ClearingId, ClearingId[]>();
  if (!pawn) return found;
  if (pawn.at === 'clearing') found.set(pawn.clearing, []);
  let edge: { place: Location; way: ClearingId[] }[] = [{ place: pawn, way: [] }];
  while (edge.length > 0)
    edge = edge.flatMap(({ place, way }) =>
      nextTo(g, seat, place).flatMap((at) => {
        if (found.has(at)) return [];
        found.set(at, [...way, at]);
        return [{ place: inClearing(at), way: [...way, at] }];
      }),
    );
  return found;
}
/** How many moves it is to each clearing. Those out of reach are missing. */
export const distances = (g: Game, seat: Seat): Map<ClearingId, number> =>
  new Map([...ways(g, seat)].map(([at, way]) => [at, way.length]));
/** 7.5: the nearest of these, and the first in the list of those that are equally near. */
export function nearest(g: Game, seat: Seat, places: ClearingId[]): ClearingId | null {
  const far = distances(g, seat);
  const near = Math.min(...places.map((at) => far.get(at) ?? Infinity));
  return places.find((at) => far.get(at) === near) ?? null;
}

/** One move of the way there, for one item. */
function towards(g: Game, seat: Seat, goal: ClearingId, p: Progress): Act | null {
  const from = pawnAt(g, seat);
  const to = ways(g, seat).get(goal)?.[0];
  if (!from || !to || usableItems(g, seat).length === 0) return null;
  if (from.at === 'clearing' && whatForbidsLeaving(g, seat, from.clearing)) return null;
  return {
    id: `move:${to}`,
    action: 'move',
    label: 'Move',
    subject: { type: 'pawn', seat },
    from,
    to: inClearing(to),
    run(c) {
      p.memo.goal = goal;
      exhaustItems(c, seat);
      movePieces(c, { actor: seat, from, to: inClearing(to), pieces: [{ seat, kind: 'pawn', count: 1 }] });
    },
  };
}

/** Into any of the forests next to him, for nothing (7.4.3, 7.7.3). Chance decides which. */
export function slips(g: Game, seat: Seat): Act[] {
  const from = pawnAt(g, seat);
  if (!from || (from.at === 'clearing' && whatForbidsLeaving(g, seat, from.clearing))) return [];
  const forests = from.at === 'forest' ? adjacentForests(g, from.forest) : forestsAt(g, from.clearing);
  return forests.map((forest) => ({
    id: `slip:${forest}`,
    action: 'slip',
    label: 'Slip',
    subject: { type: 'pawn', seat },
    from,
    to: { at: 'forest', forest },
    run: (c) =>
      movePieces(c, {
        actor: seat,
        from,
        to: { at: 'forest', forest },
        pieces: [{ seat, kind: 'pawn', count: 1 }],
      }),
  }));
}

interface Errand {
  law: string;
  name: string;
  /** Whether it is one of the actions of this turn. */
  isDue(g: Game, seat: Seat): boolean;
  /** Where he goes for it, even without the items to do anything there (7.5). */
  goal(g: Game, seat: Seat): ClearingId | null;
  /** What he does once he is there, after this many times. */
  act(g: Game, p: Progress, at: ClearingId, times: number): Act | null;
  /** Default 1. */
  most?(g: Game, seat: Seat): number;
  /** He goes somewhere else for the next one. */
  movesOn?: true;
}
/** Go to the nearest place where he can do something, and do it. */
export const errand = ({ law, name, isDue, goal, act, most, movesOn }: Errand): Step => ({
  law,
  name,
  start(_g, { memo }) {
    delete memo.goal;
  },
  acts(g, p) {
    const { seat, memo, done } = p;
    const times = done.filter((id) => !id.startsWith('move:')).length;
    if (!isDue(g, seat) || times >= (most?.(g, seat) ?? 1)) return [];
    const at = (memo.goal as ClearingId | undefined) ?? goal(g, seat);
    if (at === null) return [];
    if (at !== hereOf(g, seat)) return [towards(g, seat, at, p)].filter((x) => x !== null);
    const found = act(g, p, at, times);
    if (!found) return [];
    return [
      {
        ...found,
        run(c) {
          if (movesOn) delete memo.goal;
          else memo.goal = at;
          found.run(c);
        },
      },
    ];
  },
});
