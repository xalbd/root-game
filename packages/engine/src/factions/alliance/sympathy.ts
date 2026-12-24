import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, canPlace, clearingsOf, warriorsAt } from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { isSympathetic, nextSympathy, sympathetic } from './board.ts';
import { payment, spendSupporters, supportersOf } from './supporters.ts';

/** Law 8.4.2.2.1. The warriors must belong to one player. */
const underMartialLaw = (g: Game, seat: Seat, at: ClearingId): boolean =>
  [...g.s.seats.keys()].some((other) => other !== seat && warriorsAt(g, at, other) >= 3);

/** Law 8.4.2.1, without clearings where no token can be placed (6.2.2). */
function targets(g: Game, seat: Seat): ClearingId[] {
  const held = sympathetic(g, seat);
  return clearingsOf(g).filter(
    (at) =>
      !held.includes(at) &&
      (held.length === 0 || adjacentTo(g, at, seat).some((next) => held.includes(next))) &&
      canPlace(g, seat, 'sympathy', at),
  );
}

/** Law 8.4.2. A parameter says which supporters to spend, if there is a choice. */
export function spreadChoices(g: Game, seat: Seat): Choices {
  const no = (reason: string, lawRef: string) => unavailable('spread', reason, lawRef);
  const next = nextSympathy(g, seat);
  if (!next) return no('All your sympathy tokens are on the map.', '8.2.5');
  const places = targets(g, seat);
  const options = places.flatMap((at): Option[] => {
    const martial = underMartialLaw(g, seat, at);
    const pay = payment(g, seat, at, next.cost + (martial ? 1 : 0));
    if (!pay) return [];
    const { spending, ...cards } = pay;
    return [
      {
        id: `spread:${at}`,
        action: 'spread',
        label: `Spread sympathy${spending}`,
        ...(martial ? { note: '1 extra supporter' } : {}),
        subject: { type: 'piece', seat, kind: 'token', name: 'sympathy' },
        from: { at: 'supply', seat },
        to: inClearing(at),
        points: next.points,
        ...cards,
      },
    ];
  });
  return orElse(options, () => {
    if (places.length === 0) return no('No clearing next to your sympathy can take a token.', '8.4.2.1');
    if (supportersOf(g, seat).length === 0) return no('You have no supporters.', '8.4.2.2');
    const cost = next.cost === 1 ? '1 supporter' : `${next.cost} supporters`;
    return no(
      `The next token costs ${cost} matching its clearing, and 1 more where another player has 3 or more warriors.`,
      '8.4.2.2',
    );
  });
}

/** Why it can't spread to the other clearings. */
export function refusedSpreads(g: Game, seat: Seat): Refused[] {
  const next = nextSympathy(g, seat);
  if (!next) return [];
  const places = targets(g, seat);
  return refusedPlaces(g, 'spread', 'sympathy', (at) => {
    if (isSympathetic(g, seat, at)) return because('It has your sympathy already.', '8.4.2.1');
    const no = cannotPlace(g, seat, 'sympathy', at);
    if (no) return no;
    if (!places.includes(at)) return because('It is not next to your sympathy.', '8.4.2.1');
    const martial = underMartialLaw(g, seat, at);
    const cost = next.cost + (martial ? 1 : 0);
    if (payment(g, seat, at, cost)) return null;
    const why = martial ? ', 1 of them for the 3 or more warriors of another player' : '';
    const supporters = cost === 1 ? '1 supporter' : `${cost} supporters`;
    return because(
      `It costs ${supporters} of its suit or birds${why}. You have too few.`,
      martial ? '8.4.2.2.1' : '8.4.2.2',
    );
  });
}

/** Carry out a choice from `spreadChoices`. */
export function takeSpread(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  spendSupporters(c, seat, o.to.clearing, param);
  placeSympathy(c, seat, o.to.clearing, 'spreading sympathy');
}

/** Law 8.4.2.3 and 8.6.1.4. */
export function placeSympathy(c: Ctx, seat: Seat, at: ClearingId, reason: string) {
  const points = nextSympathy(c, seat)?.points ?? 0;
  if (isSympathetic(c, seat, at) || placePieces(c, seat, 'sympathy', at) === 0) return;
  score(c, [{ seat, points, reason }]);
}
