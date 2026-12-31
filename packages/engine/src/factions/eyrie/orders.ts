import type { Option, Refused, Unavailable } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardSuit, ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  inSupply,
  ruledBy,
  warriorsAt,
  whatForbidsLeaving,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedMoves, refusedPlaces } from '../../rules/refusals.ts';
import { roostsOf } from './board.ts';
import { allows, nameOf, type Order, openOrders } from './decree.ts';
import { warriorsPerRecruit } from './leaders.ts';
import type { Column, EyrieEvent } from './state.ts';

/** What a card in the Decree lets its player do now, and why it can't be done in full, if it can't. */
interface Ways {
  options: Option[];
  failure?: { reason: string; lawRef: string };
}
const fails = (reason: string, lawRef: string, options: Option[] = []): Ways => ({
  options,
  failure: { reason, lawRef },
});
const a = ({ suit }: Order) => (suit === 'bird' ? 'any' : `a ${suit}`);

/** Law 7.5.2.1. */
function recruit(g: Game, seat: Seat, order: Order): Ways {
  const law = '7.5.2.1';
  const roosts = roostsOf(g, seat).filter((at) => allows(g, order, at));
  if (roosts.length === 0) return fails(`You have no roost in ${a(order)} clearing.`, law);
  const open = roosts.filter((at) => canPlace(g, seat, 'warrior', at));
  if (open.length === 0)
    return fails('An enemy stops you from placing warriors at your roosts there.', '6.2.2');
  const need = warriorsPerRecruit(g, seat);
  const left = inSupply(g, seat, 'warrior');
  if (left === 0) return fails('You have no warriors left to place.', law);
  const options = open.map(
    (at): Option => ({
      id: at,
      action: 'recruit',
      label: left < need ? 'Recruit one warrior, then fall into turmoil' : 'Recruit',
      subject: { type: 'warrior', seat },
      from: { at: 'supply', seat },
      to: inClearing(at),
    }),
  );
  if (left >= need) return { options };
  return fails('You must place two warriors, but have only one left.', '7.8.2', options);
}

/** Law 7.5.2.2. */
function move(g: Game, seat: Seat, order: Order): Ways {
  const options = moveOptions(g, seat, (at) => allows(g, order, at));
  if (options.length > 0) return { options };
  const holder = clearingsOf(g)
    .filter((at) => allows(g, order, at) && warriorsAt(g, at, seat) > 0)
    .map((at) => whatForbidsLeaving(g, seat, at))
    .find((x) => x);
  if (holder) return fails(`${holder.name} holds your warriors there.`, holder.lawRef);
  return hasWarriors(g, seat, order)
    ? fails('You must rule the clearing you leave or the one you enter.', '4.2.1')
    : fails(`You have no warriors in ${a(order)} clearing.`, '7.5.2.2');
}

/** Law 7.5.2.3. */
function battle(g: Game, seat: Seat, order: Order): Ways {
  const options = battleOptions(g, seat, (at) => allows(g, order, at));
  if (options.length > 0) return { options };
  return hasWarriors(g, seat, order)
    ? fails(`You have no warriors in ${a(order)} clearing with an enemy.`, '7.5.2.3')
    : fails(`You have no warriors in ${a(order)} clearing.`, '7.5.2.3');
}

const NONE_LEFT = 'All your roosts are on the map.';
/** Law 7.5.2.4. */
function build(g: Game, seat: Seat, order: Order): Ways {
  const law = '7.5.2.4';
  if (inSupply(g, seat, 'roost') === 0) return fails(NONE_LEFT, law);
  const ruled = ruledBy(g, seat).filter((at) => allows(g, order, at));
  if (ruled.length === 0) return fails(`You don't rule ${a(order)} clearing.`, law);
  const roosts = roostsOf(g, seat);
  const free = ruled.filter((at) => !roosts.includes(at));
  if (free.length === 0) return fails('There is a roost in every matching clearing you rule.', law);
  const sites = free.filter((at) => canPlace(g, seat, 'roost', at));
  if (sites.length === 0) {
    return fails('No matching clearing that you rule has room for a new roost.', '2.2.3');
  }
  return {
    options: sites.map((at) => ({
      id: at,
      action: 'build',
      label: 'Build a roost',
      subject: { type: 'piece', seat, kind: 'building', name: 'roost' },
      from: { at: 'supply', seat },
      to: inClearing(at),
    })),
  };
}

const hasWarriors = (g: Game, seat: Seat, order: Order): boolean =>
  clearingsOf(g).some((at) => allows(g, order, at) && warriorsAt(g, at, seat) > 0);

const WAYS: Record<Column, (g: Game, seat: Seat, order: Order) => Ways> = { recruit, move, battle, build };

/**
 * Every way to carry out one more card of this column (Law 7.5.2). Cards of one suit are interchangeable, so only
 * the first of them is offered. A card that can't be done in full may still be chosen, since the order is free.
 * It is done as far as possible (1.5.4), and never offered as turmoil while it can be done.
 */
export function orderOptions(
  g: Game,
  seat: Seat,
  column: Column,
): { options: Option[]; unavailable: Unavailable[] } {
  const bySuit = Map.groupBy(openOrders(g, seat, column), (o) => o.suit);
  const orders = [...bySuit.values()].flatMap(([first]) => first ?? []);
  const options: Option[] = [];
  const unavailable: Unavailable[] = [];
  for (const order of orders) {
    const { options: ways, failure } = WAYS[column](g, seat, order);
    const note = orders.length > 1 ? { note: `${nameOf(order)}, ${order.suit}` } : {};
    const own = (o: Option): Option => ({
      ...o,
      id: `order:${order.key}:${o.id}`,
      ...note,
      ...(order.card ? { card: order.card } : {}),
      ...(failure ? { causesTurmoil: true } : {}),
    });
    const nothing: Option = {
      id: 'turmoil',
      action: 'turmoil',
      label: 'Fall into turmoil',
      from: { at: 'pile', seat, pile: column },
    };
    options.push(...(ways.length > 0 ? ways : [nothing]).map(own));
    if (failure) unavailable.push({ action: column, ...note, ...failure });
  }
  return { options, unavailable };
}

/** For bots: in how many ways an order of this suit could be carried out in full as things stand. */
export function waysFor(g: Game, seat: Seat, column: Column, suit: CardSuit): number {
  const { options, failure } = WAYS[column](g, seat, { key: '', column, card: null, suit });
  return failure ? 0 : options.length;
}

/** Why an order of this suit could not be carried out in full as things stand, or null. */
export function obstacleTo(g: Game, seat: Seat, column: Column, suit: CardSuit): string | null {
  const order: Order = { key: '', column, card: null, suit };
  return WAYS[column](g, seat, order).failure?.reason ?? null;
}

/** Why the other clearings won't do for any card that is left in this column. */
export function refusedOrders(g: Game, seat: Seat, column: Column): Refused[] {
  const orders = openOrders(g, seat, column);
  const suits = [...new Set(orders.map((o) => o.suit))].join(' or ');
  const mismatch = (at: ClearingId, lawRef: string) =>
    orders.some((o) => allows(g, o, at))
      ? null
      : because(`What is left of this order needs a ${suits} clearing.`, lawRef);
  if (column === 'move') return refusedMoves(g, seat, (at) => mismatch(at, '7.5.2.2'));
  if (column !== 'build') return [];
  return refusedPlaces(g, 'build', 'roost', (at) => {
    if (inSupply(g, seat, 'roost') === 0) return because(NONE_LEFT, '7.5.2.4');
    const no = mismatch(at, '7.5.2.4');
    if (no) return no;
    if (!ruledBy(g, seat).includes(at)) return because("You don't rule it.", '7.5.2.4');
    if (roostsOf(g, seat).includes(at)) return because('It has a roost already.', '7.5.2.4');
    return cannotPlace(g, seat, 'roost', at);
  });
}

/** Carry out a choice from `orderOptions`. Returns whether it makes them fall into turmoil. */
export function takeOrder(c: Ctx, seat: Seat, column: Column, o: Option, param: Json | undefined): boolean {
  const card = o.card ?? null;
  const say = (event: EyrieEvent) => c.emit({ type: 'faction', seat, event });
  if (o.causesTurmoil) {
    if (o.action === 'recruit') placeRecruits(c, seat, clearingIn(o));
    say({ type: 'turmoil', column, card });
    return true;
  }
  say({ type: 'orderCarriedOut', turn: c.s.turn.number, column, card });
  if (o.action === 'recruit') placeRecruits(c, seat, clearingIn(o));
  else if (o.action === 'move') takeMove(c, seat, o, param);
  else if (o.action === 'battle') takeBattle(c, seat, o);
  else if (o.action === 'build') placePieces(c, seat, 'roost', clearingIn(o));
  else throw new Error(`${o.id} is not in the Decree`);
  return false;
}
const placeRecruits = (c: Ctx, seat: Seat, at: ClearingId) =>
  placePieces(c, seat, 'warrior', at, warriorsPerRecruit(c, seat));
function clearingIn(o: Option): ClearingId {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} names no clearing`);
  return o.to.clearing;
}
