import { getCard } from '../../content/index.ts';
import type { Act } from '../../core/automaton.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Zone } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { factionOf, seatOf } from '../../rules/hooks.ts';
import { handOf, inSupply, isPresent, warriorsAt } from '../../rules/queries.ts';
import { postsOf, type Service } from '../riverfolk/board.ts';
import { PAYMENTS } from '../riverfolk/funds.ts';
import { ownOf } from '../riverfolk/state.ts';
import { canCraft } from './order.ts';
import { mostFirst, pointsOf } from './targets.ts';
import { exhaustItems, usableItems } from './vagabotItems.ts';

/*
 * How bots buy from the Riverfolk, whoever plays them (Law of Rootbotics 9.7). These are the Basic Services cards. The
 * Advanced Services are optional, and not in the game.
 */

/** The row of face-up cards of the Riverfolk Robots (9.2.1), from left to right. */
export const MARKET = 'market';
const RIVERFOLK = 'riverfolk';
export const ROBOTS = 'clockwork-riverfolk';
/** 9.2.3, and the same on the cards. */
export const costFor = (g: Game, buyer: Seat): number =>
  pointsOf(g, buyer) >= 20 ? 4 : pointsOf(g, buyer) >= 10 ? 3 : 2;
/** 9.2.3: one, and one more for every trade post with pieces of the buyer. */
export const servicesPer = (g: Game, seat: Seat, buyer: Seat): number =>
  1 + postsOf(g, seat).filter((at) => isPresent(g, at, buyer)).length;

type Shop = { seat: Seat; isRobot: boolean };
const shopOf = (g: Game): Shop | undefined => {
  const seat = g.s.seats.findIndex((x) => x.faction === RIVERFOLK || x.faction === ROBOTS);
  return seat < 0 ? undefined : { seat, isRobot: g.s.seats[seat]?.faction === ROBOTS };
};
/** Their hand is open, and is their market. */
const cardsOf = (g: Game, { seat, isRobot }: Shop): CardId[] =>
  isRobot ? (seatOf(g, seat).piles[MARKET] ?? []) : handOf(g, seat);

const isPawn = (g: Game, buyer: Seat) => !factionOf(g, buyer).pieces.warrior;
/** Whose warriors pay. The Vagabot and the Automated Alliance pay with those of the Riverfolk. */
const payerOf = (g: Game, buyer: Seat, seat: Seat): Seat =>
  isPawn(g, buyer) || factionOf(g, buyer).automaton?.standsFor === 'alliance' ? seat : buyer;
const boughtBy = (g: Game, seat: Seat, buyer: Seat): Service[] => {
  const { hired } = ownOf(g, seat);
  return hired?.by === buyer && hired.turn === g.s.turn.number ? hired.services : [];
};

/** Where this bot would buy something now, if it can pay and has enough points. */
function openShop(g: Game, buyer: Seat): Shop | undefined {
  const shop = shopOf(g);
  if (!shop || shop.seat === buyer || g.s.turn.seat !== buyer) return undefined;
  const { seat, isRobot } = shop;
  if (pointsOf(g, buyer) < pointsOf(g, seat)) return undefined;
  if (!isRobot && boughtBy(g, seat, buyer).length >= servicesPer(g, seat, buyer)) return undefined;
  if (inSupply(g, payerOf(g, buyer, seat), 'warrior') < costFor(g, buyer)) return undefined;
  return isPawn(g, buyer) && usableItems(g, buyer).length === 0 ? undefined : shop;
}
function pay(c: Ctx, { seat }: Shop, buyer: Seat, service: Service) {
  const cost = costFor(c, buyer);
  const owner = payerOf(c, buyer, seat);
  c.emit({
    type: 'faction',
    seat,
    event: { type: 'serviceBought', service, by: buyer, cost, turn: c.s.turn.number },
  });
  c.emit({ type: 'warriorsKept', seat, owner, count: cost, from: null, to: PAYMENTS });
  if (isPawn(c, buyer)) exhaustItems(c, buyer);
}

/** Hand Card: the one with an item that scores the most takes the place of a card without one. Chance settles ties. */
export function buyCard(
  g: Game,
  buyer: Seat,
  instead: CardId,
  to: Zone,
  wants: (card: CardId) => boolean = () => true,
): Act[] {
  const shop = openShop(g, buyer);
  if (!shop) return [];
  const points = (card: CardId) => {
    const info = getCard(card);
    return info.kind === 'item' ? info.points : 0;
  };
  const cards = cardsOf(g, shop).filter((card) => canCraft(g, buyer, card) && wants(card));
  const [best] = mostFirst(cards, points);
  const from: Zone = shop.isRobot
    ? { zone: 'pile', seat: shop.seat, pile: MARKET }
    : { zone: 'hand', seat: shop.seat };
  return cards
    .filter((card) => best !== undefined && points(card) === points(best))
    .map((card) => ({
      id: `buy:${card}`,
      action: 'buy-card',
      label: `Buy ${getCard(card).name} from the Riverfolk`,
      subject: { type: 'card', card },
      run(c) {
        pay(c, shop, buyer, 'card');
        discard(c, buyer, instead, to);
        c.emit({ type: 'cardMoved', card, from, to });
      },
    }));
}

/** Whether it can buy Mercenaries now (Law 11.2.7.3). */
function mercenaries(g: Game, buyer: Seat): Shop | undefined {
  const shop = openShop(g, buyer);
  if (!shop || isPawn(g, buyer) || g.s.turn.phase === 'birdsong') return undefined;
  return boughtBy(g, shop.seat, buyer).includes('mercenaries') ? undefined : shop;
}
const FEW = 2;
/** For a battle with few warriors. */
export function hireFor(c: Ctx, buyer: Seat, at: ClearingId) {
  const shop = mercenaries(c, buyer);
  if (shop && warriorsAt(c, at, buyer) <= FEW && warriorsAt(c, at, shop.seat) > 0)
    pay(c, shop, buyer, 'mercenaries');
}
/** For a building that can't be placed otherwise. */
export function orHire(g: Game, buyer: Seat, find: (g: Game) => Act[]): Act[] {
  const acts = find(g);
  const shop = acts.length > 0 ? undefined : mercenaries(g, buyer);
  if (!shop) return acts;
  const there = seatOf(g, shop.seat);
  const hired = {
    by: buyer,
    turn: g.s.turn.number,
    services: [...boughtBy(g, shop.seat, buyer), 'mercenaries' as const],
  };
  const seats = g.s.seats.with(shop.seat, { ...there, own: { ...ownOf(g, shop.seat), hired } });
  return find({ ...g, s: { ...g.s, seats } }).map((act) => ({
    ...act,
    run(c) {
      pay(c, shop, buyer, 'mercenaries');
      act.run(c);
    },
  }));
}
