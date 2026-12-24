import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat, Suit } from '../../core/types.ts';
import { inClearing, placePieces, removeAllEnemies } from '../../rules/pieces.ts';
import { inSupply, mayChange, suitsOf } from '../../rules/queries.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { baseName, basesOf, SUITS, sympathetic } from './board.ts';
import { payment, spendSupporters } from './supporters.ts';

const REVOLT_COST = 2;
type Site = { at: ClearingId; suit: Suit };
/** The Lost City can hold any base, so there the suit is part of the choice. */
const idOf = (g: Game, { at, suit }: Site) =>
  `revolt:${at}${SUITS.every((x) => suitsOf(g, at).includes(x)) ? `:${suit}` : ''}`;

/** Law 8.4.1.1. */
export function sites(g: Game, seat: Seat): Site[] {
  const taken = basesOf(g, seat);
  const left = SUITS.filter((suit) => inSupply(g, seat, baseName(suit)) > 0);
  return sympathetic(g, seat)
    .filter((at) => !taken.includes(at) && mayChange(g, seat, at))
    .flatMap((at) => left.filter((suit) => suitsOf(g, at).includes(suit)).map((suit) => ({ at, suit })));
}

/** Law 8.4.1. A parameter says which supporters to spend, if there is a choice. */
export function revoltChoices(g: Game, seat: Seat): Choices {
  const no = (reason: string, lawRef: string) => unavailable('revolt', reason, lawRef);
  const places = sites(g, seat);
  const options = places.flatMap(({ at, suit }): Option[] => {
    const pay = payment(g, seat, at, REVOLT_COST);
    if (!pay) return [];
    const { spending, ...cards } = pay;
    return [
      {
        id: idOf(g, { at, suit }),
        action: 'revolt',
        label: `Revolt${spending}`,
        subject: { type: 'piece', seat, kind: 'building', name: baseName(suit) },
        from: { at: 'supply', seat },
        to: inClearing(at),
        ...cards,
      },
    ];
  });
  return orElse(options, () => {
    if (basesOf(g, seat).length === SUITS.length) return no('All your bases are on the map.', '8.4.1.1');
    if (places.length === 0) {
      return no('You have no sympathy in a clearing that matches a base on your board.', '8.4.1.1');
    }
    return no('You need 2 supporters matching a clearing with sympathy and without its base.', '8.4.1.2');
  });
}

/** Carry out a choice from `revoltChoices`. */
export function takeRevolt(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const site = sites(c, seat).find((x) => o.id === idOf(c, x));
  if (!site) throw new Error(`${o.id} is not a revolt`);
  c.emit({ type: 'faction', seat, event: { type: 'revolt', at: site.at } });
  spendSupporters(c, seat, site.at, param);
  c.push('alliance.revolt', 'rise', { seat, ...site });
  removeAllEnemies(c, seat, [site.at]);
}

/** The rest of Law 8.4.1.3. Its own frame, so that it comes after everything the removal sets off. */
export const revolt: FrameHandler = {
  enter(c, f) {
    const { seat, at, suit } = f.data as Site & { seat: Seat };
    c.pop();
    placePieces(c, seat, baseName(suit), at);
    const matching = sympathetic(c, seat).filter((x) => suitsOf(c, x).includes(suit));
    placePieces(c, seat, 'warrior', at, matching.length);
    trainOfficer(c, seat);
  },
};

/** If there is a warrior left for it (Law 1.5.4). */
export function trainOfficer(c: Ctx, seat: Seat) {
  if (inSupply(c, seat, 'warrior') > 0) c.emit({ type: 'warriorsBoxed', seat, count: 1 });
}
