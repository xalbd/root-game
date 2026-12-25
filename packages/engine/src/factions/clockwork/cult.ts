import type { Act, BotChoice, Progress, Script, Step } from '../../core/automaton.ts';
import type { FactionModule, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { CardId, CardSuit, ClearingId, Seat, Suit } from '../../core/types.ts';
import { drawInto } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { inClearing, isTripped, payPieces, placePieces, removePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  doesRule,
  enemyPlayersOf,
  inSupply,
  openSlots,
  printedSuit,
  replaceableAt,
  suitsOf,
  warriorsAt,
  whatForbidsPlacing,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { garrison, settle } from '../corners.ts';
import { gardenName, gardensOf, hasGarden, isGarden, ritualPoints, SUITS } from '../cult/board.ts';
import { cult } from '../cult/index.ts';
import { LOST_SOULS, pileOf, REVEALED, zoneOf } from '../cult/state.ts';
import { afterDone, battleIn, firstAct, placeAct } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, canCraft, craftForFree } from './order.ts';
import { buyCard, orHire } from './services.ts';
import { atRandom, botCorners } from './setup.ts';
import { nightmareStep } from './steps.ts';
import { byPriority, bySetup, countAt, enemiesAt, mostFirst, pointsOf } from './targets.ts';

const ID = 'clockwork-cult';
export const CONSPIRACIES = ['convert', 'crusade', 'convert', 'crusade', 'sanctify'] as const;
type Conspiracy = (typeof CONSPIRACIES)[number];
/** 8.3.3 */
const FIRST_SPACE = CONSPIRACIES.length - 1;
/** 8.4.2.II */
const CRUSADING = 2;
const SOULS_AT_FIRST = 3;

export type LizardEvent =
  | { type: 'ordered'; suit: CardSuit }
  | { type: 'marked'; space: number }
  /** The Spiteful card has given its point for this crusade. */
  | { type: 'spited' };
/** `order` stays until the next Birdsong. */
type Own = { order: CardSuit | null; space: number; spited: boolean };
const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
const souls = (g: Game, seat: Seat): CardId[] => pileOf(g, seat, LOST_SOULS);
const revealed = (g: Game, seat: Seat): CardId[] => pileOf(g, seat, REVEALED);
const nowAt = (g: Game, seat: Seat): Conspiracy => CONSPIRACIES[ownOf(g, seat).space] ?? 'convert';

/** 8.4.1 */
function commonSuit(g: Game, seat: Seat): CardSuit {
  const counts = Map.groupBy(souls(g, seat), boardSuit);
  const most = Math.max(0, ...[...counts.values()].map((x) => x.length));
  const [suit, ...others] = [...counts].filter(([, cards]) => cards.length === most).map(([x]) => x);
  return suit && others.length === 0 ? suit : 'bird';
}
const setOrder: Step = {
  law: '8.4.1',
  name: 'Set the order',
  does: (c, { seat }) =>
    c.emit({ type: 'faction', seat, event: { type: 'ordered', suit: commonSuit(c, seat) } }),
};
const ordered = (g: Game, seat: Seat): ClearingId[] => {
  const { order } = ownOf(g, seat);
  return byPriority(
    g,
    clearingsOf(g).filter((at) => order === 'bird' || (order !== null && suitsOf(g, at).includes(order))),
  );
};

const mostPoints = (g: Game) => (players: Seat[]) => mostFirst(bySetup(g, players), (x) => pointsOf(g, x));
/** 8.4.2: the player first, then the clearing. */
function targetsOf(g: Game, seat: Seat, kind: string, fits: (at: ClearingId) => boolean) {
  const places = ordered(g, seat).filter((at) => fits(at) && whatForbidsPlacing(g, seat, at) === null);
  const has = (who: Seat) => (at: ClearingId) => replaceableAt(g, at, who).some((p) => p.kind === kind);
  const [target] = mostPoints(g)(enemyPlayersOf(g, seat).filter((x) => places.some(has(x))));
  return target === undefined ? null : { target, places: places.filter(has(target)) };
}
type Replacing = { action: 'convert' | 'sanctify'; target: Seat; at: ClearingId; from: string; to: string };
const replaceAct = (seat: Seat, { action, target, at, from, to }: Replacing): Act => {
  const kind = action === 'convert' ? 'warrior' : 'building';
  return {
    id: `${action}:${from}:${at}`,
    action,
    label: action === 'convert' ? 'Convert a warrior' : 'Sanctify a building',
    subject:
      kind === 'warrior'
        ? { type: 'warrior', seat: target }
        : { type: 'piece', seat: target, kind, name: from },
    from: inClearing(at),
    to: inClearing(at),
    target,
    ...(action === 'sanctify' && { points: 1 }),
    run(c) {
      if (isTripped(c, seat, at)) return;
      c.push('cult.replace', 'place', { seat, at, name: to });
      removePieces(c, 'effect', [{ seat: target, kind, name: from, count: 1, at, by: seat, replaced: true }]);
    },
  };
};
function converts(g: Game, seat: Seat): Act[] {
  const found = inSupply(g, seat, 'warrior') > 0 ? targetsOf(g, seat, 'warrior', () => true) : null;
  if (!found) return [];
  const { target, places } = found;
  const [at] = mostFirst(places, (x) => enemiesAt(g, x, seat, ['building']));
  return at ? [replaceAct(seat, { action: 'convert', target, at, from: 'warrior', to: 'warrior' })] : [];
}
/** Chance decides between different buildings. */
function sanctifies(g: Game, seat: Seat): Act[] {
  const garden = (at: ClearingId) => gardenName(printedSuit(g, at));
  const found = targetsOf(g, seat, 'building', (at) => inSupply(g, seat, garden(at)) > 0);
  if (!found) return [];
  const { target, places } = found;
  const [at] = mostFirst(places, (x) => -enemiesAt(g, x, seat, ['warrior']));
  if (!at) return [];
  return replaceableAt(g, at, target)
    .filter((p) => p.kind === 'building')
    .map(({ name }) => replaceAct(seat, { action: 'sanctify', target, at, from: name, to: garden(at) }));
}
const crusadeIn = (g: Game, seat: Seat) => (at: ClearingId) =>
  warriorsAt(g, at, seat) < CRUSADING ? null : battleIn(g, seat, at, mostPoints(g));
/** The Fanatics card: the most defenseless buildings, then the most points. */
const fanaticsIn = (g: Game, seat: Seat, at: ClearingId) =>
  battleIn(g, seat, at, (players) =>
    mostFirst(
      players,
      (x) => (warriorsAt(g, at, x) > 0 ? 0 : countAt(g, at, x, ['building'])),
      (x) => pointsOf(g, x),
    ),
  );

const PERFORM: Record<Conspiracy, (g: Game, seat: Seat) => Act[]> = {
  convert: converts,
  crusade: (g, seat) => firstAct(ordered(g, seat), crusadeIn(g, seat)),
  sanctify: sanctifies,
};
/** 8.4.2: spaces with nothing to do are passed over. After a round of those it is over. */
function nextConspiracy(g: Game, p: Progress): Act[] {
  const { seat, memo } = p;
  if (seatOf(g, seat).boxed === 0) return [];
  for (let i = 1; i <= CONSPIRACIES.length; i++) {
    const space = (ownOf(g, seat).space + i) % CONSPIRACIES.length;
    const what = CONSPIRACIES[space] as Conspiracy;
    const acts = PERFORM[what](g, seat);
    if (acts.length === 0) continue;
    return acts.map((act) => ({
      ...act,
      run(c) {
        memo.crusades = what === 'crusade';
        if (what === 'convert' && act.to?.at === 'clearing' && hasTrait(c, seat, 'fanatics'))
          memo.fanatics = act.to.clearing;
        c.emit({ type: 'faction', seat, event: { type: 'marked', space } });
        c.emit({ type: 'warriorsBoxed', seat, count: -1 });
        c.emit({ type: 'named', seat, name: NAMES[what] });
        act.run(c);
      },
    }));
  }
  return [];
}
const NAMES: Record<Conspiracy, string> = { convert: 'Convert', crusade: 'Crusade', sanctify: 'Sanctify' };
const conspire: Step = {
  law: '8.4.2',
  name: 'Perform conspiracies',
  acts(g, p) {
    const { seat, memo } = p;
    if (memo.crusades) {
      const more = firstAct(afterDone(ordered(g, seat), p), crusadeIn(g, seat));
      if (more.length > 0) return more;
    }
    if (memo.fanatics) {
      const act = fanaticsIn(g, seat, memo.fanatics as ClearingId);
      if (act)
        return [
          {
            ...act,
            run(c) {
              delete memo.fanatics;
              act.run(c);
            },
          },
        ];
    }
    return nextConspiracy(g, p);
  },
};

const ritualsOf = (g: Game, seat: Seat): number =>
  levelOf(g, seat) === 'easy' ? 3 : isHard(g, seat) ? 5 : 4;
/** 8.5.1 */
function ritualSite(g: Game, seat: Seat, suit: Suit): ClearingId | undefined {
  const sites = byPriority(g, clearingsOf(g)).filter(
    (at) => suitsOf(g, at).includes(suit) && canPlace(g, seat, 'warrior', at),
  );
  return mostFirst(
    sites,
    (at) => (openSlots(g, at) > 0 ? 1 : 0),
    (at) => enemiesAt(g, at, seat, ['building']),
  )[0];
}
/** 8.5.2: a warrior becomes an acolyte, and the card is discarded for good. */
function birdRitual(g: Game, seat: Seat, card: CardId): Omit<Act, 'id' | 'action' | 'label'> {
  const [at] = mostFirst(byPriority(g, clearingsOf(g)), (x) => warriorsAt(g, x, seat));
  const from = at && warriorsAt(g, at, seat) > 0 ? at : undefined;
  return {
    subject: { type: 'card', card },
    ...(from && { from: inClearing(from) }),
    run(c) {
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, LOST_SOULS), to: zoneOf(seat, REVEALED) });
      // Through the Lost Souls, or it would come back there.
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, REVEALED), to: zoneOf(seat, LOST_SOULS) });
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, LOST_SOULS), to: { zone: 'discard' } });
      if (from) {
        payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at: from }]);
        c.emit({ type: 'warriorsBoxed', seat, count: 1 });
      }
      if (hasTrait(c, seat, 'martyrs') && inSupply(c, seat, 'warrior') > 0)
        c.emit({ type: 'warriorsBoxed', seat, count: 1 });
    },
  };
}
const rituals: Step = {
  law: '8.5',
  name: 'Rituals',
  acts(g, { seat, done, memo }) {
    const garden = memo.garden as { at: ClearingId; suit: Suit } | undefined;
    if (garden) {
      const { at, suit } = garden;
      const name = gardenName(suit);
      const acts = orHire(g, seat, (now) =>
        doesRule(now, seat, at) && canPlace(now, seat, name, at) && inSupply(now, seat, name) > 0
          ? [
              placeAct(g, seat, name, at, 1, (c) => {
                delete memo.garden;
                placePieces(c, seat, name, at);
              }),
            ]
          : [],
      );
      if (acts.length > 0) return acts;
    }
    const card = souls(g, seat).at(-1);
    if (card === undefined || done.filter((x) => x.startsWith('ritual')).length >= ritualsOf(g, seat))
      return [];
    const suit = boardSuit(card);
    const what = { id: `ritual:${card}`, action: 'ritual', label: `Perform a ${suit} ritual` };
    if (suit === 'bird') {
      const act = birdRitual(g, seat, card);
      return [
        {
          ...what,
          ...act,
          run(c) {
            delete memo.garden;
            act.run(c);
          },
        },
      ];
    }
    const at = ritualSite(g, seat, suit);
    return [
      {
        ...what,
        subject: { type: 'card', card },
        ...(at && { to: inClearing(at) }),
        run(c) {
          if (at) memo.garden = { at, suit };
          else delete memo.garden;
          c.emit({ type: 'cardMoved', card, from: zoneOf(seat, LOST_SOULS), to: zoneOf(seat, REVEALED) });
          if (at) placePieces(c, seat, 'warrior', at);
        },
      },
    ];
  },
};

/** 8.6.1 */
function trackPoints(g: Game, seat: Seat, order: CardSuit | null): number {
  const suit =
    order === 'bird' ? mostFirst(SUITS, (x) => -gardensOf(g, seat, x))[0] : SUITS.find((x) => x === order);
  return suit ? ritualPoints(g, seat, suit) : 0;
}
const scoreTrack: Step = {
  law: '8.6.1',
  name: 'Score',
  does(c, { seat }) {
    const points = trackPoints(c, seat, ownOf(c, seat).order);
    if (points > 0) score(c, [{ seat, points, reason: 'their gardens' }]);
  },
};
/** 8.6.2 and 8.6.3: the first card revealed ends on top. */
const putBack: Step = {
  law: '8.6.2',
  name: 'Discard the Lost Souls',
  does(c, { seat }) {
    for (const card of [...souls(c, seat)])
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, LOST_SOULS), to: { zone: 'discard' } });
    for (const card of revealed(c, seat).toReversed())
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, REVEALED), to: zoneOf(seat, LOST_SOULS) });
  },
};
/** 8.6.4 */
const craft: Step = {
  law: '8.6.4',
  name: 'Craft',
  acts(g, { seat, done }) {
    const [card] = revealed(g, seat);
    if (done.length === 0)
      return [
        {
          id: 'reveal',
          action: 'reveal',
          label: 'Reveal the top card',
          from: { at: 'deck' },
          to: { at: 'pile', seat, pile: REVEALED },
          run: (c) => void drawInto(c, zoneOf(seat, REVEALED)),
        },
      ];
    if (done.includes('craft') || card === undefined) return [];
    if (!canCraft(g, seat, card))
      return buyCard(g, seat, card, zoneOf(seat, REVEALED), (x) => boardSuit(x) !== 'bird');
    return [
      {
        id: 'craft',
        action: 'craft',
        label: 'Craft its item',
        subject: { type: 'card', card },
        points: 1,
        run: (c) => craftForFree(c, seat, card),
      },
    ];
  },
};
const addSoul: Step = {
  law: '8.6.4',
  name: 'Add it to the Lost Souls',
  does(c, { seat }) {
    for (const card of [...revealed(c, seat)])
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, REVEALED), to: zoneOf(seat, LOST_SOULS) });
    if (hasTrait(c, seat, 'erratic')) drawInto(c, zoneOf(seat, LOST_SOULS));
  },
};

const script: Script = {
  birdsong: [setOrder, conspire],
  daylight: [rituals],
  evening: [scoreTrack, putBack, craft, addSoul, nightmareStep],
};

/** 8.3 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const home = atRandom(c, botCorners(c, seat));
    if (!home) throw new Error('the map has no corners');
    settle(c, seat, home);
    placePieces(c, seat, 'warrior', home, 4);
    placePieces(c, seat, gardenName(printedSuit(c, home)), home);
    garrison(c, seat, adjacentTo(c, home), 1);
    for (let i = 0; i < SOULS_AT_FIRST; i++) drawInto(c, zoneOf(seat, LOST_SOULS));
  },
};

const [REVENGE, WILTED, SPITE] = [`${ID}.revenge`, `${ID}.wilted`, `${ID}.spite`];
const sum = (pieces: Removal['pieces']) => pieces.reduce((n, p) => n + p.count, 0);
function losses(g: Game, seat: Seat, { cause, pieces }: Removal): Trigger[] {
  const own = pieces.filter((p) => p.seat === seat);
  const gardens = sum(own.filter((p) => isGarden(p.name)));
  const isOwnTurn = g.s.turn.seat === seat;
  const found: Trigger[] = [];
  // 8.2.2. Our ruling: outside of their turn, as their board and the example on page 16 have it.
  if (!isOwnTurn && own.some((p) => p.kind === 'warrior'))
    found.push({
      because: seat,
      kind: REVENGE,
      step: 'start',
      data: { seat },
      label: 'Robot Revenge',
      independent: true,
    });
  // 8.2.3
  if (gardens > 0)
    found.push({
      because: seat,
      kind: WILTED,
      step: 'start',
      data: { seat, count: gardens },
      label: 'A lost garden of the Logical Lizards',
      independent: true,
    });
  const tokens = pieces.some((p) => p.by === seat && p.seat !== seat && p.kind === 'token');
  if (isOwnTurn && cause === 'battle' && tokens && hasTrait(g, seat, 'spiteful') && isCrusading(g, seat))
    found.push({
      because: seat,
      kind: SPITE,
      step: 'start',
      data: { seat },
      label: 'Spiteful',
      independent: true,
    });
  return found;
}
const isCrusading = (g: Game, seat: Seat): boolean =>
  g.s.turn.phase === 'birdsong' && nowAt(g, seat) === 'crusade' && !ownOf(g, seat).spited;
type Loss = { seat: Seat; count: number };
const revenge: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as Loss;
    c.pop();
    if (inSupply(c, seat, 'warrior') === 0) return;
    c.emit({ type: 'named', seat, name: 'Robot Revenge' });
    c.emit({ type: 'warriorsBoxed', seat, count: 1 });
  },
};
const wilted: FrameHandler = {
  enter(c, f) {
    const { seat, count } = f.data as Loss;
    c.pop();
    for (const card of souls(c, seat).slice(-count).toReversed())
      c.emit({ type: 'cardMoved', card, from: zoneOf(seat, LOST_SOULS), to: { zone: 'discard' } });
  },
};
const spite: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as Loss;
    c.pop();
    if (ownOf(c, seat).spited) return;
    c.emit({ type: 'faction', seat, event: { type: 'spited' } });
    score(c, [{ seat, points: 1, reason: 'Spiteful' }]);
  },
};

export type ClockworkCultSummary = BotChoice & {
  /** What their conspiracies and points go by, from Birdsong on. */
  suit: CardSuit | null;
  /** The most common suit in the Lost Souls now. */
  next: CardSuit;
  /** The space of the marker on the track of conspiracies. */
  space: number;
  gardens: Record<Suit, { built: number; points: number }>;
  /** Cards revealed each Daylight. */
  rituals: number;
};

/** Law of Rootbotics 8: Logical Lizards. */
export const clockworkCult: FactionModule<Own, LizardEvent> = automaton<Own, LizardEvent>({
  id: ID,
  setupOrder: 'F',
  startsInCorner: true,
  pieces: { ...cult.pieces },
  piles: { [LOST_SOULS]: 'all', [REVEALED]: 'all' },
  takesDiscards: LOST_SOULS, // 8.2.4
  automaton: {
    standsFor: 'cult',
    script,
    levels: {
      easy: 'When you perform Rituals, reveal only three cards from your Lost Souls.',
      challenging: 'When you perform Rituals, instead reveal five cards from your Lost Souls.',
      nightmare:
        'When you perform Rituals, instead reveal five cards from your Lost Souls. At the end of Evening, score one victory point.',
    },
    traits: {
      spiteful: {
        name: 'Spiteful',
        text: 'Whenever you Crusade, score one extra victory point if you remove any tokens.',
      },
      erratic: {
        name: 'Erratic',
        text: 'At the end of your turn, draw a card and add it to your Lost Souls.',
      },
      fanatics: {
        name: 'Fanatics',
        text: 'Whenever you Convert, battle in that clearing after converting the warrior. In this battle, deal an extra hit. (Player tie: target player with most defenseless buildings, then most points.)',
      },
      martyrs: {
        name: 'Martyrs',
        text: 'Whenever you perform a bird ritual, also place a warrior from your supply into your Acolytes box.',
      },
    },
  },
  initial: () => ({ order: null, space: FIRST_SPACE, spited: false }),
  setup: `${ID}.setup`,
  frames: { [`${ID}.setup`]: setup, [REVENGE]: revenge, [WILTED]: wilted, [SPITE]: spite },
  evolve(own, e) {
    if (e.type === 'ordered') own.order = e.suit;
    else if (e.type === 'marked') Object.assign(own, { space: e.space, spited: false });
    else own.spited = true;
  },
  summary: (g, seat): ClockworkCultSummary => ({
    ...choiceOf(g, seat),
    suit: ownOf(g, seat).order,
    next: commonSuit(g, seat),
    space: ownOf(g, seat).space,
    gardens: Object.fromEntries(
      SUITS.map((suit) => [suit, { built: gardensOf(g, seat, suit), points: ritualPoints(g, seat, suit) }]),
    ) as ClockworkCultSummary['gardens'],
    rituals: ritualsOf(g, seat),
  }),
  hooks: {
    alwaysRules: (g, { seat }, at) => hasGarden(g, seat, at), // 8.2.1
    extraHits: (g, { seat }, b) =>
      b.attacker === seat &&
      g.s.turn.phase === 'birdsong' &&
      nowAt(g, seat) === 'convert' &&
      hasTrait(g, seat, 'fanatics')
        ? { name: 'their Fanatics', count: 1 }
        : null,
    onRemoved: (g, { seat }, removal) => losses(g, seat, removal),
  },
});
