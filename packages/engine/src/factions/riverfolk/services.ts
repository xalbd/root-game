import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Trigger } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { giveCard, subjectCard } from '../../rules/cards.ts';
import { factionOf } from '../../rules/hooks.ts';
import { handOf, hasRivers, inSupply, isPresent } from '../../rules/queries.ts';
import { type Choices, together, unavailable } from '../choices.ts';
import { cardsToCoerce, coerceOptions, endCoerce, pretend, startCoerce } from '../vagabond/coerce.ts';
import { exhaust, paidItems, payAny, readyItems } from '../vagabond/items.ts';
import { postsOf, SERVICES, type Service } from './board.ts';
import { PAYMENTS, payIn } from './funds.ts';
import { hirerOf, ownOf } from './state.ts';

/** Law 11.2.6.2: one, and one more for every trade post with pieces of the buyer. */
export const servicesFor = (g: Game, seat: Seat, buyer: Seat): number =>
  1 + postsOf(g, seat).filter((at) => isPresent(g, at, buyer)).length;

/** Law 11.2.6.3: who has no warriors pays with items. */
const paysWithItems = (g: Game, buyer: Seat): boolean => !factionOf(g, buyer).pieces.warrior;
const means = (g: Game, buyer: Seat): number =>
  paysWithItems(g, buyer) ? readyItems(g, buyer).length : inSupply(g, buyer, 'warrior');

type Sale = {
  seat: Seat;
  buyer: Seat;
  left: number;
  /** A Jailor has spent a card that counts as an item, so they have to buy something now (26.12.2). */
  coerced?: true;
};
/** Any item will do to pay with, so it makes no difference which one the card stands for. */
const ANY = 'coins';

/** Law 11.2.6. */
export const opensShop = (g: Game, seat: Seat, buyer: Seat): Trigger[] =>
  buyer === seat
    ? []
    : [
        {
          because: seat,
          kind: 'riverfolk.shop',
          step: 'ask',
          data: { seat, buyer, left: servicesFor(g, seat, buyer) } satisfies Sale,
          label: 'Buy services of the Riverfolk',
        },
      ];

export const shop: FrameHandler = {
  enter(c, f) {
    const { seat, buyer, left, coerced } = f.data as Sale;
    if (f.step === 'after') {
      endCoerce(c, buyer);
      return c.goto('ask', { seat, buyer, left } satisfies Sale);
    }
    const { options, unavailable: missing } = offers(c, seat, buyer);
    const cards = coerced ? [] : coercing(c, seat, buyer);
    if (left === 0 || options.length + cards.length === 0) return c.pop();
    c.ask({
      seat: buyer,
      kind: 'riverfolk.services',
      lawRef: '11.2.6',
      prompt: coerced
        ? 'What do you buy? Your card counts as one of the items. You lose 1 point afterwards.'
        : `Buy services of the Riverfolk? You can buy ${left === 1 ? 'one' : left}. You pay with ${
            paysWithItems(c, buyer) ? 'items that you exhaust' : 'warriors from your supply'
          }.`,
      options: coerced
        ? options
        : [...options, ...cards, { id: 'continue', action: 'continue', label: 'Go on' }],
      unavailable: missing,
    });
  },
  answer(c, f, _d, o, param) {
    if (o.action === 'continue') return c.pop();
    const sale = f.data as Sale;
    if (o.action === 'coerce') {
      startCoerce(c, sale.buyer, subjectCard(o), ANY);
      return c.goto('ask', { ...sale, coerced: true } satisfies Sale);
    }
    c.goto(sale.coerced ? 'after' : 'ask', { ...sale, left: sale.left - 1 } satisfies Sale);
    buy(c, sale, o, param);
  },
};

/** Law 26.12.2. */
const coercing = (g: Game, seat: Seat, buyer: Seat): Option[] => {
  if (!paysWithItems(g, buyer)) return [];
  const cards = cardsToCoerce(g, buyer).filter(
    (card) => offers(pretend(g, buyer, card, ANY), seat, buyer).options.length > 0,
  );
  return coerceOptions(cards, buyer);
};

function offers(g: Game, seat: Seat, buyer: Seat): Choices {
  return together(SERVICES.map((service) => offer(g, seat, buyer, service)));
}

function offer(g: Game, seat: Seat, buyer: Seat, service: Service): Choices {
  const action = `buy-${service}`;
  const cost = ownOf(g, seat).costs[service] ?? 0;
  const why = whyNot(g, seat, buyer, service, cost);
  if (why) return unavailable(action, why.reason, why.lawRef);
  const base: Option = {
    id: action,
    action,
    label: service === 'boats' ? 'Buy Riverboats' : 'Buy Mercenaries',
    note: `costs ${cost} ${paysWithItems(g, buyer) ? 'item' : 'warrior'}${cost === 1 ? '' : 's'}`,
    ...payment(g, buyer, cost),
  };
  if (service !== 'card') return { options: [base], unavailable: [] };
  return {
    options: handOf(g, seat).map((card) => ({
      ...base,
      id: `${action}:${card}`,
      label: `Buy ${getCard(card).name}`,
      subject: { type: 'card', card },
      from: { at: 'hand', seat },
    })),
    unavailable: [],
  };
}

function whyNot(g: Game, seat: Seat, buyer: Seat, service: Service, cost: number) {
  if (service === 'card' && handOf(g, seat).length === 0)
    return { reason: 'The Riverfolk have no cards.', lawRef: '11.2.7.1' };
  if (service === 'boats' && hasRivers(g, buyer))
    return { reason: 'Rivers are paths for you already.', lawRef: '11.2.7.2' };
  if (service === 'mercenaries' && paysWithItems(g, buyer))
    return { reason: 'The Vagabond cannot buy Mercenaries.', lawRef: '11.2.7.3.2' };
  if (service === 'mercenaries' && hirerOf(g, seat, service) !== null)
    return { reason: 'You have them already.', lawRef: '11.2.7.3' };
  if (means(g, buyer) >= cost) return null;
  return paysWithItems(g, buyer)
    ? { reason: `It costs ${cost} items, and you have fewer to exhaust.`, lawRef: '11.2.6.3' }
    : { reason: `It costs ${cost} warriors, and you have fewer in your supply.`, lawRef: '11.2.6.1' };
}

/** What shows on an option, with a choice between items if there is one. */
function payment(g: Game, buyer: Seat, cost: number): Pick<Option, 'costs' | 'param'> {
  if (!paysWithItems(g, buyer)) {
    return {
      costs: [
        { subject: { type: 'warrior', seat: buyer }, from: { at: 'supply', seat: buyer }, count: cost },
      ],
    };
  }
  return payAny(buyer, readyItems(g, buyer), cost);
}

function buy(c: Ctx, { seat, buyer }: Sale, o: Option, param: Json | undefined) {
  const service = SERVICES.find((x) => o.action === `buy-${x}`);
  const cost = service && ownOf(c, seat).costs[service];
  if (!service || !cost) throw new Error(`${o.id} is not for sale`);
  c.emit({
    type: 'faction',
    seat,
    event: { type: 'serviceBought', service, by: buyer, cost, turn: c.s.turn.number },
  });
  if (paysWithItems(c, buyer)) {
    exhaust(c, buyer, paidItems(readyItems(c, buyer), cost, param));
    payIn(c, seat, cost);
  } else {
    c.emit({ type: 'warriorsKept', seat, owner: buyer, count: cost, from: null, to: PAYMENTS });
  }
  if (service === 'card') giveCard(c, seat, subjectCard(o), { zone: 'hand', seat: buyer });
}
