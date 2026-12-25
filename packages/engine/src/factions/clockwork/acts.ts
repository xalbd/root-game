import type { Act, Progress, Step } from '../../core/automaton.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { battleOptions, everyWay, takeBattle } from '../../rules/actions.ts';
import { inClearing, isTripped, movePieces, placePieces } from '../../rules/pieces.ts';
import { score } from '../../rules/score.ts';
import { isFerried } from '../../rules/terrain.ts';
import { ORDER } from './order.ts';
import { hireFor } from './services.ts';
import { bySetup } from './targets.ts';

/** What is left of a list after the last act of this step. The acts are called after what they are about. */
export function afterDone<T extends string>(list: readonly T[], p: Progress): T[] {
  const last = p.done.at(-1);
  const i = last === undefined ? -1 : list.findIndex((x) => last.endsWith(`:${x}`));
  return list.slice(i + 1);
}

/** The first of a list for which there is an act. */
export function firstAct<T>(list: readonly T[], act: (x: T) => Act | null | undefined): Act[] {
  for (const x of list) {
    const found = act(x);
    if (found) return [found];
  }
  return [];
}

/** A battle there with the first of the players in this order whom the bot can battle (2.3). */
export function battleIn(
  g: Game,
  seat: Seat,
  at: ClearingId,
  order: (players: Seat[]) => Seat[],
): Act | null {
  const options = battleOptions(g, seat, (x) => x === at);
  const players = bySetup(
    g,
    options.flatMap(({ target }) => (target !== undefined && target < g.s.seats.length ? [target] : [])),
  );
  const [target] = order(players);
  const option = options.find((o) => o.target === target);
  if (!option) return null;
  return {
    ...option,
    id: `battle:${at}`,
    run(c) {
      hireFor(c, seat, at);
      takeBattle(c, seat, option);
    },
  };
}

/** Where the bot could go with warriors from here (2.3), the Ferry included. */
export const waysFrom = (g: Game, seat: Seat, from: ClearingId) =>
  everyWay(g, seat, from, (to) => ({
    id: `${from}:${to}`,
    action: 'move',
    label: 'Move',
    subject: { type: 'warrior', seat },
    from: inClearing(from),
    to: inClearing(to),
  }));
export type Way = ReturnType<typeof waysFrom>[number];
export const endOf = ({ to }: Way): ClearingId => {
  if (to?.at !== 'clearing') throw new Error('a bot only moves to clearings');
  return to.clearing;
};

/** Move that many warriors. `then` runs before anything it sets off. */
export function moveAct(seat: Seat, from: ClearingId, way: Way, count: number, then?: () => void): Act {
  return {
    ...way,
    id: `move:${from}`,
    label: `Move ${count} ${count === 1 ? 'warrior' : 'warriors'}`,
    run(c) {
      if (isTripped(c, seat, from)) return;
      then?.();
      movePieces(c, {
        actor: seat,
        from: inClearing(from),
        to: inClearing(endOf(way)),
        pieces: [{ seat, kind: 'warrior', count }],
        ...isFerried(way),
      });
    },
  };
}

export function placeAct(
  g: Game,
  seat: Seat,
  name: string,
  at: ClearingId,
  count: number,
  run?: (c: Ctx) => void,
): Act {
  const kind = g.rules.factions[g.s.seats[seat]?.faction ?? '']?.pieces[name]?.kind ?? 'warrior';
  return {
    id: `place:${name}:${at}`,
    action: 'place',
    label: count === 1 ? `Place a ${name}` : `Place ${count} ${name}s`,
    subject: name === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, kind, name },
    from: { at: 'supply', seat },
    to: inClearing(at),
    run: run ?? ((c) => void placePieces(c, seat, name, at, count)),
  };
}

export const orderPlace = (seat: Seat) => ({ at: 'pile' as const, seat, pile: ORDER });

/** Steps that score something without a pause. */
export const scores = (
  law: string,
  name: string,
  points: (g: Game, seat: Seat) => number,
  reason: string,
): Step => ({
  law,
  name,
  does(c, { seat }) {
    const n = points(c, seat);
    if (n !== 0) score(c, [{ seat, points: n, reason }]);
  },
});
