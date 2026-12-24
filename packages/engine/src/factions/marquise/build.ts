import type { Cost, Option, Refused, Unavailable } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, canPlace, mayChange, ruledBy, tokensAt } from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { score } from '../../rules/score.ts';
import { BUILDINGS, type Building, nextBuilding } from './board.ts';
import { chosenSpread, type Spread, spreadParam, sum } from './spread.ts';

/** Law 6.5.4.2: wood in the chosen clearing, and wherever clearings you rule connect it to. */
export function woodFor(g: Game, seat: Seat, chosen: ClearingId): Spread {
  const ruled = new Set(ruledBy(g, seat));
  const reached = new Set([chosen]);
  for (const at of reached) {
    for (const next of adjacentTo(g, at, seat)) if (ruled.has(next)) reached.add(next);
  }
  return Object.fromEntries(
    [...reached].flatMap((at) => {
      const wood = mayChange(g, seat, at) ? tokensAt(g, at, seat, 'wood') : 0;
      return wood > 0 ? [[at, wood]] : [];
    }),
  );
}

/** Law 6.5.4. A parameter says which wood to use, if there is a choice. */
export function buildOptions(g: Game, seat: Seat): Option[] {
  const places = ruledBy(g, seat).map((at) => ({ at, wood: woodFor(g, seat, at) }));
  return BUILDINGS.flatMap((name) => {
    const next = nextBuilding(g, seat, name);
    if (!next) return [];
    return places
      .filter(({ at, wood }) => canPlace(g, seat, name, at) && sum(wood) >= next.cost)
      .map(({ at, wood }) => ({
        id: `build:${name}:${at}`,
        action: 'build',
        label: `Build a ${name}`,
        subject: { type: 'piece', seat, kind: 'building', name },
        from: { at: 'supply', seat },
        to: inClearing(at),
        ...payment(seat, next.cost, wood),
        points: next.points,
      }));
  });
}

/** Why each building can't go in the other clearings. */
export const refusedBuilds = (g: Game, seat: Seat): Refused[] =>
  BUILDINGS.flatMap((name) => {
    const next = nextBuilding(g, seat, name);
    if (!next) return [];
    return refusedPlaces(g, 'build', name, (at) => {
      if (!ruledBy(g, seat).includes(at)) return because("You don't rule it.", '6.5.4.1');
      const wood = sum(woodFor(g, seat, at));
      if (wood >= next.cost) return cannotPlace(g, seat, name, at);
      return because(`It costs ${next.cost} wood, and only ${wood} can reach this clearing.`, '6.5.4.2');
    });
  });

/** Which wood, or a choice of it. */
function payment(seat: Seat, cost: number, wood: Spread): Pick<Option, 'param' | 'costs'> {
  const choice = spreadParam(cost, wood);
  if (choice.param || cost === 0) return choice;
  const costs = Object.entries(chosenSpread(cost, wood, undefined)).map(
    ([at, count]): Cost => ({
      subject: { type: 'piece', seat, kind: 'token', name: 'wood' },
      from: inClearing(at),
      count,
    }),
  );
  return { costs };
}

/** Why there are no `buildOptions`. */
export function cannotBuild(g: Game, seat: Seat): Unavailable {
  const no = (reason: string, lawRef: string): Unavailable => ({ action: 'build', reason, lawRef });
  const left = BUILDINGS.filter((name) => nextBuilding(g, seat, name));
  if (left.length === 0) return no('All your buildings are on the map.', '6.5.4.1');
  const ruled = ruledBy(g, seat);
  if (ruled.length === 0) return no("You don't rule any clearing.", '6.5.4.1');
  if (!left.some((name) => ruled.some((at) => canPlace(g, seat, name, at)))) {
    return no('No clearing you rule has room for another building.', '2.2.3');
  }
  return no(
    'You need more wood. It has to be where you build, or connected to it through clearings you rule.',
    '6.5.4.2',
  );
}

type Site = { name: Building; at: ClearingId };

/** Carry out a choice from `buildOptions`. */
export function takeBuild(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const name = BUILDINGS.find((b) => o.subject?.type === 'piece' && o.subject.name === b);
  const next = name && nextBuilding(c, seat, name);
  if (!next || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a building`);
  const at = o.to.clearing;
  c.push('marquise.build', 'place', { name, at } satisfies Site);
  const wood = chosenSpread(next.cost, woodFor(c, seat, at), param);
  payPieces(
    c,
    Object.entries(wood).map(([from, count]) => ({ seat, kind: 'token', name: 'wood', count, at: from })),
  );
}

/** Law 6.5.4.3. Its own frame, so that it comes after anything that paying sets off. */
export const build: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { name, at } = f.data as Site;
    const points = nextBuilding(c, seat, name)?.points ?? 0;
    c.pop();
    placePieces(c, seat, name, at);
    score(c, [{ seat, points, reason: `building a ${name}` }]);
  },
};
