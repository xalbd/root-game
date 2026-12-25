import { getCard } from '../../content/index.ts';
import type { BotChoice, Script, Step } from '../../core/automaton.ts';
import type { Option } from '../../core/decisions.ts';
import type { FactionEvent } from '../../core/events.ts';
import { controllerOf } from '../../core/hirelings.ts';
import type { Ctx, FactionModule, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Suit } from '../../core/types.ts';
import { discard, drawInto, subjectCard } from '../../rules/cards.ts';
import { factionOf, isAutomaton, seatOf } from '../../rules/hooks.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  hasRivers,
  inSupply,
  isPresent,
  riverside,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, together, unavailable } from '../choices.ts';
import {
  hasPost,
  isPost,
  POSTS_PER_SUIT,
  postName,
  SERVICES,
  type Service,
  SUITS,
} from '../riverfolk/board.ts';
import { boxOf, keep, PAYMENTS, type Purse, payIn, total } from '../riverfolk/funds.ts';
import { hirerOf, type RiverfolkEvent } from '../riverfolk/state.ts';
import { afterDone, battleIn, firstAct, placeAct } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, canCraft, craftForFree, orderOf } from './order.ts';
import { LAW } from './script.ts';
import { costFor, ROBOTS as ID, MARKET, servicesPer } from './services.ts';
import { nightmareStep } from './steps.ts';
import { byPriority, bySetup, countAt, enemiesAt, isOrdered, mostFirst, pointsOf } from './targets.ts';

/** 9.2.1 */
const CARDS = 5;
/** 9.6.2 */
const STAYING = 2;
/** The Ferocious card. */
const FEROCIOUS = 3;

/** `hired` is as for the Riverfolk. The two conditions of Protectionism hold for the rest of the turn (9.2.4). */
type Own = {
  hired: { by: Seat; turn: number; services: Service[] } | null;
  shield: boolean;
  sword: boolean;
};
type Bought = Extract<RiverfolkEvent, { type: 'serviceBought' }>;
export type RobotEvent = Bought | { type: 'checked'; shield: boolean; sword: boolean };
const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
const marketOf = (g: Game, seat: Seat): CardId[] => seatOf(g, seat).piles[MARKET] ?? [];
const marketZone = (seat: Seat) => ({ zone: 'pile' as const, seat, pile: MARKET });
const paymentsOf = (g: Game, seat: Seat): Purse => boxOf(g, seat, PAYMENTS);

const ordered = (g: Game, seat: Seat): ClearingId[] =>
  byPriority(
    g,
    clearingsOf(g).filter((at) => isOrdered(g, seat, at)),
  );
const isBird = (g: Game, seat: Seat): boolean => {
  const card = orderOf(g, seat);
  return card !== null && boardSuit(card) === 'bird';
};
/** Whoever has the most warriors in the Payments box, which can be the Riverfolk themselves (9.5.1, 9.6.1). */
function bestCustomer(g: Game, seat: Seat): Seat | undefined {
  const purse = paymentsOf(g, seat);
  const paid = bySetup(
    g,
    [...g.s.seats.keys()].filter((x) => (purse[x] ?? 0) > 0),
  );
  return mostFirst(paid, (x) => purse[x] ?? 0)[0];
}

/** 9.4.1 */
const stock: Step = {
  law: '9.4.1',
  name: 'Stock the Market',
  acts(g, { seat, done, memo }) {
    const missing = CARDS - marketOf(g, seat).length;
    if (done.length > 0 || missing <= 0) return [];
    return [
      {
        id: 'stock',
        action: 'reveal',
        label: `Add ${missing === 1 ? 'a card' : `${missing} cards`} to the Market`,
        from: { at: 'deck' },
        to: { at: 'pile', seat, pile: MARKET },
        run(c) {
          const added = Array.from({ length: missing }, () => drawInto(c, marketZone(seat)));
          memo.added = added.filter((card) => card !== null);
        },
      },
    ];
  },
};
/** 9.4.2 */
const craft: Step = {
  law: '9.4.2',
  name: 'Craft an item',
  acts(g, { seat, done, memo }) {
    const added = (memo.added ?? []) as CardId[];
    const card = added.find((x) => canCraft(g, seat, x));
    if (done.length > 0 || card === undefined) return [];
    return [
      {
        id: 'craft',
        action: 'craft',
        label: `Craft ${getCard(card).name}`,
        subject: { type: 'card', card },
        points: 1,
        run(c) {
          craftForFree(c, seat, card);
          discard(c, seat, card, marketZone(seat));
        },
      },
    ];
  },
};

/** 9.5.1 */
const build: Step = {
  law: '9.5.1',
  name: 'Build and garrison',
  acts(g, { seat, done }) {
    if (done.length > 0) return [];
    const postAt = (at: ClearingId): Suit | undefined =>
      SUITS.find(
        (suit) =>
          suitsOf(g, at).includes(suit) &&
          inSupply(g, seat, postName(suit)) > 0 &&
          canPlace(g, seat, postName(suit), at),
      );
    const customer = bestCustomer(g, seat);
    const sites = mostFirst(
      ordered(g, seat).filter((at) => !hasPost(g, seat, at)),
      (at) => (customer !== undefined && isPresent(g, at, customer) ? 1 : 0),
    );
    return firstAct(sites, (at) => {
      const suit = postAt(at);
      if (!suit) return null;
      return {
        ...placeAct(g, seat, postName(suit), at, 1, (c) => {
          if (placePieces(c, seat, postName(suit), at) > 0)
            placePieces(c, seat, 'warrior', at, garrisonOf(c, seat));
        }),
        label: 'Place a trade post',
      };
    });
  },
};
const garrisonOf = (g: Game, seat: Seat): number =>
  levelOf(g, seat) === 'easy' ? 0 : isHard(g, seat) ? 2 : 1;

/** 9.5.2 */
const recruit: Step = {
  law: '9.5.2',
  name: 'Recruit',
  acts(g, { seat, done }) {
    const places = (isBird(g, seat) ? byPriority(g, riverside(g)) : ordered(g, seat))
      .filter((at) => canPlace(g, seat, 'warrior', at))
      .slice(0, inSupply(g, seat, 'warrior'));
    if (done.length > 0 || places.length === 0) return [];
    return [
      {
        id: 'recruit',
        action: 'recruit',
        label: `Recruit ${places.length}`,
        subject: { type: 'warrior', seat },
        run(c) {
          for (const at of places) placePieces(c, seat, 'warrior', at);
        },
      },
    ];
  },
};
const check: Step = {
  law: '9.2.4',
  name: 'Check for Protectionism',
  does(c, { seat }) {
    const shield = total(paymentsOf(c, seat)) === 0;
    const sword = inSupply(c, seat, 'warrior') === 0;
    c.emit({ type: 'faction', seat, event: { type: 'checked', shield, sword } });
  },
};
const isProtecting = (g: Game, seat: Seat): boolean => ownOf(g, seat).shield || ownOf(g, seat).sword;
/** 9.5.3 */
const organize: Step = {
  law: '9.5.3',
  name: 'Organize',
  acts(g, { seat, done }) {
    if (done.length > 0 || !isProtecting(g, seat)) return [];
    const sites = byPriority(g, clearingsOf(g)).filter(
      (at) => isPresent(g, at, seat) && canPlace(g, seat, 'warrior', at),
    );
    const [at] = mostFirst(sites, (x) => enemiesAt(g, x, seat));
    const count = at ? Math.min(2, inSupply(g, seat, 'warrior')) : 0;
    return [
      {
        id: 'protectionism',
        action: 'place',
        label: 'Protectionism',
        points: 1,
        subject: { type: 'warrior', seat },
        ...(at && count > 0 && { from: { at: 'supply', seat }, to: inClearing(at) }),
        run(c) {
          c.emit({ type: 'named', seat, name: 'Protectionism' });
          score(c, [{ seat, points: 1, reason: 'Protectionism' }]);
          if (at) placePieces(c, seat, 'warrior', at, count);
        },
      },
    ];
  },
};
/** 9.5.4 */
const battles: Step = {
  law: '9.5.4',
  name: 'Battle',
  acts(g, p) {
    const { seat } = p;
    const { shield, sword } = ownOf(g, seat);
    const places = shield ? byPriority(g, clearingsOf(g)) : sword ? ordered(g, seat) : [];
    const purse = paymentsOf(g, seat);
    return firstAct(afterDone(places, p), (at) =>
      battleIn(g, seat, at, (players) => mostFirst(players, (x) => -(purse[x] ?? 0))),
    );
  },
};

/** 9.6.1 */
const cashIn: Step = {
  law: '9.6.1',
  name: 'Score',
  does(c, { seat }) {
    const who = bestCustomer(c, seat);
    if (who === undefined) return;
    const count = paymentsOf(c, seat)[who] ?? 0;
    keep(c, seat, { [who]: count }, PAYMENTS, null);
    score(c, [{ seat, points: count, reason: 'their payments' }]);
  },
};
/** 9.6.2 */
const racketeering: Step = {
  law: '9.6.2',
  name: 'Racketeering',
  acts: (g, p) =>
    isProtecting(g, p.seat)
      ? firstAct(afterDone(byPriority(g, clearingsOf(g)), p), (at) => {
          const count = warriorsAt(g, at, p.seat) - STAYING;
          if (count <= 0) return null;
          return {
            id: `collect:${at}`,
            action: 'remove',
            label: `${count} ${count === 1 ? 'warrior goes' : 'warriors go'} into the Payments box`,
            subject: { type: 'warrior', seat: p.seat },
            from: inClearing(at),
            run(c) {
              payPieces(c, [{ seat: p.seat, kind: 'warrior', name: 'warrior', count, at }]);
              payIn(c, p.seat, count);
            },
          };
        })
      : [],
};
/** 9.6.3 */
const discardLeftmost: Step = {
  law: '9.6.3',
  name: 'Discard from the Market',
  does(c, { seat }) {
    for (const card of marketOf(c, seat).slice(0, ownOf(c, seat).shield ? 2 : 1))
      discard(c, seat, card, marketZone(seat));
  },
};

const script: Script = {
  birdsong: [stock, craft],
  daylight: [build, recruit, check, organize, battles],
  evening: [cashIn, racketeering, discardLeftmost, nightmareStep],
};

/** 9.3 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    for (const at of riverside(c)) placePieces(c, seat, 'warrior', at);
    payIn(c, seat, 1);
    for (let i = 0; i < CARDS; i++) drawInto(c, marketZone(seat));
  },
};

/* 9.2.3: what people buy at the start of their Birdsong. */
const SHOP = `${ID}.services`;
type Sale = { seat: Seat; buyer: Seat; bought: number; left: number };
const hasWarriors = (g: Game, buyer: Seat): boolean => factionOf(g, buyer).pieces.warrior !== undefined;

function whyNot(g: Game, seat: Seat, buyer: Seat, service: Service) {
  const cost = costFor(g, buyer);
  if (service === 'card' && marketOf(g, seat).length === 0)
    return { reason: 'The Market is empty.', lawRef: `${LAW} 9.2.3` };
  if (service === 'boats' && hasRivers(g, buyer))
    return { reason: 'Rivers are paths for you already.', lawRef: '11.2.7.2' };
  if (service === 'mercenaries' && hirerOf(g, seat, service) !== null)
    return { reason: 'You have them already.', lawRef: '11.2.7.3' };
  if (service === 'mercenaries' && !hasWarriors(g, buyer) && !hasTrait(g, seat, 'involved'))
    return { reason: 'The Vagabond cannot buy Mercenaries.', lawRef: '11.2.7.3.2' };
  if (inSupply(g, hasWarriors(g, buyer) ? buyer : seat, 'warrior') >= cost) return null;
  return {
    reason: hasWarriors(g, buyer)
      ? `It costs ${cost} warriors, and you have fewer in your supply.`
      : `The Riverfolk Robots pay ${cost} of their own warriors for you, and have fewer in their supply.`,
    lawRef: `${LAW} 9.2.3`,
  };
}
const LABELS: Record<Service, string> = {
  card: '',
  boats: 'Buy Riverboats',
  mercenaries: 'Buy Mercenaries',
};
function offer(g: Game, { seat, buyer }: Sale, service: Service): Choices {
  const action = `buy-${service}`;
  const no = whyNot(g, seat, buyer, service);
  if (no) return unavailable(action, no.reason, no.lawRef);
  const count = costFor(g, buyer);
  const payer = hasWarriors(g, buyer) ? buyer : seat;
  const base: Option = {
    id: action,
    action,
    label: LABELS[service],
    note: `costs ${count} ${payer === buyer ? 'warriors' : 'of their own warriors'}`,
    costs: [{ subject: { type: 'warrior', seat: payer }, from: { at: 'supply', seat: payer }, count }],
  };
  if (service !== 'card') return { options: [base], unavailable: [] };
  return {
    options: marketOf(g, seat).map((card) => ({
      ...base,
      id: `${action}:${card}`,
      label: `Buy ${getCard(card).name}`,
      subject: { type: 'card', card },
      from: { at: 'pile', seat, pile: MARKET },
    })),
    unavailable: [],
  };
}
const opens = (g: Game, seat: Seat, buyer: Seat): Trigger[] =>
  buyer === seat || isAutomaton(g, buyer) || seatOf(g, buyer).victory.type !== 'points'
    ? []
    : [
        {
          because: seat,
          kind: SHOP,
          step: 'ask',
          data: { seat, buyer, bought: 0, left: servicesPer(g, seat, buyer) } satisfies Sale,
          label: 'Buy services of the Riverfolk Robots',
        },
      ];
/** Short enough for the bar at the top. The Involved card matters more than how one pays, which every service says. */
function question(g: Game, { seat, buyer, left }: Sale): string {
  if (hasTrait(g, seat, 'involved') && hirerOf(g, seat, 'mercenaries') === null)
    return `Buy ${left === 1 ? 'a service' : `up to ${left} services`}? Without Mercenaries, the Robots fight for your enemies this turn.`;
  return `Buy services of the Riverfolk Robots? You can buy ${left === 1 ? 'one' : left}. ${
    hasWarriors(g, buyer)
      ? 'You pay with warriors from your supply.'
      : 'They pay with their own warriors, since you have none.'
  }`;
}
const shop: FrameHandler = {
  enter(c, f) {
    const sale = f.data as Sale;
    const { buyer, left } = sale;
    const { options, unavailable: missing } = together(SERVICES.map((x) => offer(c, sale, x)));
    if (left === 0 || options.length === 0) return close(c, sale);
    c.ask({
      seat: buyer,
      kind: SHOP,
      lawRef: `${LAW} 9.2.3`,
      prompt: question(c, sale),
      options: [...options, { id: 'continue', action: 'continue', label: 'Go on' }],
      unavailable: missing,
    });
  },
  answer(c, f, _d, o) {
    const sale = f.data as Sale;
    const { seat, buyer, bought, left } = sale;
    const service = SERVICES.find((x) => o.action === `buy-${x}`);
    if (!service) return close(c, sale);
    c.goto('ask', { seat, buyer, bought: bought + 1, left: left - 1 } satisfies Sale);
    const cost = costFor(c, buyer);
    c.emit({
      type: 'faction',
      seat,
      event: { type: 'serviceBought', service, by: buyer, cost, turn: c.s.turn.number },
    });
    const owner = hasWarriors(c, buyer) ? buyer : seat;
    c.emit({ type: 'warriorsKept', seat, owner, count: cost, from: null, to: PAYMENTS });
    if (service === 'card')
      c.emit({
        type: 'cardMoved',
        card: subjectCard(o),
        from: marketZone(seat),
        to: { zone: 'hand', seat: buyer },
      });
  },
};
/** The Greedy card, once for all that they bought. */
function close(c: Ctx, { seat, buyer, bought }: Sale) {
  c.pop();
  const best = [...c.s.seats.keys()].every((x) => pointsOf(c, x) <= pointsOf(c, buyer));
  if (bought > 0 && best && hasTrait(c, seat, 'greedy')) score(c, [{ seat, points: 1, reason: 'Greedy' }]);
}

const LOST = `${ID}.lost`;
type Loss = { seat: Seat; by: Seat; posts: number };
/** Only printed on their board: half of the remover's warriors leave the Payments box. */
const losses = (g: Game, seat: Seat, { pieces }: Removal): Trigger[] =>
  [
    ...Map.groupBy(
      pieces.filter((p) => p.seat === seat && isPost(p.name) && p.by !== seat),
      (p) => controllerOf(g.s, p.by),
    ),
  ].flatMap(([by, posts]) =>
    by === null || !(paymentsOf(g, seat)[by] ?? 0)
      ? []
      : [
          {
            because: seat,
            kind: LOST,
            step: 'start',
            data: { seat, by, posts: posts.reduce((n, p) => n + p.count, 0) } satisfies Loss,
            label: 'A lost trade post of the Riverfolk Robots',
            independent: true,
          },
        ],
  );
const lost: FrameHandler = {
  enter(c, f) {
    const { seat, by, posts } = f.data as Loss;
    c.pop();
    for (let i = 0; i < posts; i++) {
      const count = Math.ceil((paymentsOf(c, seat)[by] ?? 0) / 2);
      if (count > 0) keep(c, seat, { [by]: count }, PAYMENTS, null);
    }
  },
};

/** The Involved card: whoever's turn it is did not buy Mercenaries, so all of their enemies have them. */
function isAgainst(g: Game, seat: Seat, who: Seat): boolean {
  const { turn } = g.s;
  return (
    hasTrait(g, seat, 'involved') &&
    turn.phase !== 'birdsong' &&
    turn.seat !== who &&
    who !== seat &&
    !isAutomaton(g, turn.seat) &&
    hirerOf(g, seat, 'mercenaries') === null
  );
}

export type ClockworkRiverfolkSummary = BotChoice & {
  /** Who has a service that lasts until the end of this turn. */
  hired: { by: Seat; services: Service[] } | null;
  /** Trade posts on the map. */
  posts: Record<Suit, number>;
  /** Protectionism, only in their own Daylight and Evening. */
  protects: { shield: boolean; sword: boolean } | null;
  /** What a service costs each other seat now, and how many they can buy in a turn. */
  sells: Record<Seat, { cost: number; count: number }>;
  /** Whose warriors in the Payments box score next. */
  customer: Seat | null;
};
function summary(g: Game, seat: Seat): ClockworkRiverfolkSummary {
  const lasting = SERVICES.filter((x) => x !== 'card' && hirerOf(g, seat, x) !== null);
  const by = lasting[0] ? hirerOf(g, seat, lasting[0]) : null;
  const { shield, sword } = ownOf(g, seat);
  const others = [...g.s.seats.keys()].filter((x) => x !== seat);
  return {
    ...choiceOf(g, seat),
    hired: by === null ? null : { by, services: lasting },
    posts: Object.fromEntries(
      SUITS.map((suit) => [suit, POSTS_PER_SUIT - inSupply(g, seat, postName(suit))]),
    ) as Record<Suit, number>,
    protects: g.s.turn.seat === seat && g.s.turn.phase !== 'birdsong' ? { shield, sword } : null,
    sells: Object.fromEntries(
      others.map((x) => [x, { cost: costFor(g, x), count: servicesPer(g, seat, x) }]),
    ),
    customer: bestCustomer(g, seat) ?? null,
  };
}

/** Law of Rootbotics 9: Riverfolk Robots. */
export const clockworkRiverfolk: FactionModule<Own, RobotEvent> = automaton<Own, RobotEvent>({
  id: ID,
  setupOrder: 'G',
  pieces: {
    warrior: { kind: 'warrior', count: 15 },
    // 9.2.2: unlike those of the Riverfolk, they come back.
    ...Object.fromEntries(SUITS.map((suit) => [postName(suit), { kind: 'token', count: POSTS_PER_SUIT }])),
  },
  piles: { [MARKET]: 'all' },
  boxes: [PAYMENTS],
  automaton: {
    standsFor: 'riverfolk',
    script,
    orderCard: (g, seat) => marketOf(g, seat).at(-1) ?? null, // 9.4.3
    levels: {
      easy: 'Whenever you Build and Garrison, place no warrior at the trade post.',
      challenging: 'Whenever you Build and Garrison, instead place two warriors at the trade post.',
      nightmare:
        'Whenever you Build and Garrison, instead place two warriors at the trade post. At the end of Evening, score one victory point.',
    },
    traits: {
      greedy: {
        name: 'Greedy',
        text: 'Score one victory point whenever the player with the most points buys any number of your services.',
      },
      involved: {
        name: 'Involved',
        text: 'If a human does not buy your Mercenaries service on their turn, treat your warriors as if all of that player’s enemies bought Mercenaries. The Vagabond can buy Mercenaries to avoid this penalty but does not benefit from the service.',
      },
      garrison: {
        name: 'Garrison',
        text: 'As defender in battle, you are never defenseless, and your trade posts each add one to your maximum rolled hits.',
      },
      ferocious: {
        name: 'Ferocious',
        text: 'As attacker in battle, your maximum rolled hits is always three.',
      },
    },
  },
  initial: () => ({ hired: null, shield: false, sword: false }),
  setup: `${ID}.setup`,
  frames: { [`${ID}.setup`]: setup, [SHOP]: shop, [LOST]: lost },
  evolve(own, e) {
    if (e.type === 'checked') return void Object.assign(own, { shield: e.shield, sword: e.sword });
    const before = own.hired?.turn === e.turn ? own.hired.services : [];
    own.hired = { by: e.by, turn: e.turn, services: [...before, e.service] };
  },
  redact: (e): FactionEvent => e,
  summary,
  hooks: {
    makesRiversPaths: (g, { seat }, who) => hirerOf(g, seat, 'boats') === who,
    fightsFor: (g, { seat }, who) =>
      g.s.turn.phase !== 'birdsong' &&
      ((hirerOf(g, seat, 'mercenaries') === who && hasWarriors(g, who)) || isAgainst(g, seat, who)),
    onTurnStart: (g, { seat }, who) => opens(g, seat, who),
    onRemoved: (g, { seat }, removal) => losses(g, seat, removal),
    maxRolledHits: (g, { seat }, b) =>
      b.attacker === seat && hasTrait(g, seat, 'ferocious')
        ? FEROCIOUS
        : b.defender === seat && hasTrait(g, seat, 'garrison')
          ? warriorsAt(g, b.at, seat) + countAt(g, b.at, seat, ['token'])
          : undefined,
    isDefenseless: (g, { seat }, b) =>
      hasTrait(g, seat, 'garrison') ? false : warriorsAt(g, b.at, seat) === 0,
  },
});
