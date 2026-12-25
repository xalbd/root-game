import type { Act, BotChoice, Progress, Script, Step } from '../../core/automaton.ts';
import { controllerOf } from '../../core/hirelings.ts';
import type { FactionModule, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { CardSuit, ClearingId, Seat, Suit } from '../../core/types.ts';
import { askForCard, discard, drawInto, subjectCard } from '../../rules/cards.ts';
import { isAutomaton, seatOf } from '../../rules/hooks.ts';
import { inClearing, isTripped, movePieces, payPieces, placePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  buildingsAt,
  canPlace,
  clearingsOf,
  doesRule,
  handOf,
  inSupply,
  isOfClearing,
  mayChange,
  openSlots,
  placeName,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { garrison, settle } from '../corners.ts';
import {
  BUILDINGS,
  BURROW,
  type Building,
  builtOf,
  hasTunnel,
  type Minister,
  TUNNEL,
  TUNNEL_COUNT,
  tunnelsOf,
} from '../duchy/board.ts';
import { duchy } from '../duchy/index.ts';
import { afterDone, battleIn, endOf, firstAct, moveAct, placeAct, scores, waysFrom } from './acts.ts';
import { automaton } from './automaton.ts';
import { COURT, nameOf, SUIT_OF } from './ministers.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, orderOf } from './order.ts';
import { LAW } from './script.ts';
import { orHire } from './services.ts';
import { atRandom, botCorners } from './setup.ts';
import { craftStep, discardStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, countAt, enemiesAt, isOrdered, mostFirst, pointsOf } from './targets.ts';

const ID = 'clockwork-duchy';
/** 10.5.1, and what the Brigadier needs (10.7.4). */
const [PARTY, SMALL_PARTY] = [4, 3];
/** 10.6.1 */
const [LONELY, GARRISON] = [2, 4];
/** 10.5.3 */
const PLENTY = 9;

export type DrillbitEvent =
  { type: 'swayed'; minister: Minister } | { type: 'ministerLost'; minister: Minister };
type Own = { swayed: Minister[] };
const swayedBy = (g: Game, seat: Seat): Minister[] => (seatOf(g, seat).own as Own).swayed;
const has = (g: Game, seat: Seat, minister: Minister): boolean => swayedBy(g, seat).includes(minister);

const hasBuilding = (g: Game, seat: Seat, at: ClearingId): boolean =>
  BUILDINGS.some((name) => buildingsAt(g, at, seat, name) > 0);
const ordered = (g: Game, seat: Seat): ClearingId[] =>
  byPriority(
    g,
    clearingsOf(g).filter((at) => isOrdered(g, seat, at)),
  );
/** On the map. They rule the Burrow too (10.2.2). */
const ruled = (g: Game, seat: Seat): ClearingId[] =>
  byPriority(
    g,
    clearingsOf(g).filter((at) => doesRule(g, seat, at)),
  );
const isBird = (g: Game, seat: Seat): boolean => {
  const card = orderOf(g, seat);
  return card !== null && boardSuit(card) === 'bird';
};

/** 10.4.3: as many Mole icons as there are citadels on the map, going by the example on page 21. */
const recruitCount = (g: Game, seat: Seat): number =>
  (levelOf(g, seat) === 'easy' ? 1 : isHard(g, seat) ? 3 : 2) +
  builtOf(g, seat, 'citadel') +
  (has(g, seat, 'foremole') ? 1 : 0);
const recruit: Step = {
  law: '10.4.3',
  name: 'Recruit',
  acts(g, { seat, done }) {
    const count = Math.min(recruitCount(g, seat), inSupply(g, seat, 'warrior'));
    return done.length > 0 || count === 0 ? [] : [placeAct(g, seat, 'warrior', BURROW, count)];
  },
};

/** 10.5.1 and its ties, with those of the Invaders card. */
function bestDig(g: Game, seat: Seat, sites: ClearingId[], likeBird: boolean): ClearingId | undefined {
  const of =
    (...kinds: string[]) =>
    (at: ClearingId) =>
      enemiesAt(g, at, seat, kinds);
  const fewestWarriors = (at: ClearingId) => -of('warrior')(at);
  const ties = hasTrait(g, seat, 'invaders')
    ? [of('building'), fewestWarriors]
    : likeBird
      ? [of('building', 'token')]
      : [(at: ClearingId) => openSlots(g, at), fewestWarriors];
  return mostFirst(sites, ...ties)[0];
}
function digAct(g: Game, seat: Seat, least: number, likeBird: boolean): Act | null {
  const waiting = warriorsAt(g, BURROW, seat);
  if (waiting < least) return null;
  const sites = ordered(g, seat).filter(
    (at) => !hasTunnel(g, seat, at) && !hasBuilding(g, seat, at) && canPlace(g, seat, TUNNEL, at),
  );
  const at = bestDig(g, seat, sites, likeBird);
  if (!at) return null;
  // 10.5.1.II
  const [source] =
    inSupply(g, seat, TUNNEL) > 0
      ? []
      : mostFirst(byPriority(g, tunnelsOf(g, seat)), (x) => -warriorsAt(g, x, seat)).filter((x) =>
          mayChange(g, seat, x),
        );
  if (inSupply(g, seat, TUNNEL) === 0 && !source) return null;
  return {
    ...placeAct(g, seat, TUNNEL, at, 1, (c) => {
      if (isTripped(c, seat, at)) return;
      c.emit({ type: 'named', seat, name: 'Dig' });
      if (source) payPieces(c, [{ seat, kind: 'token', name: TUNNEL, count: 1, at: source }]);
      placePieces(c, seat, TUNNEL, at);
      movePieces(c, {
        actor: seat,
        from: inClearing(BURROW),
        to: inClearing(at),
        pieces: [{ seat, kind: 'warrior', count: Math.min(partyOf(c, seat), waiting) }],
      });
    }),
    id: `dig:${at}`,
    action: 'dig',
    label: 'Dig a tunnel',
    ...(source && { from: inClearing(source) }),
  };
}
const partyOf = (g: Game, seat: Seat): number => (hasTrait(g, seat, 'overwhelm') ? SMALL_PARTY : PARTY);
const dig: Step = {
  law: '10.5.1',
  name: 'Dig',
  acts(g, { seat, done }) {
    if (done.length >= (hasTrait(g, seat, 'overwhelm') ? 2 : 1)) return [];
    const act = digAct(g, seat, partyOf(g, seat), isBird(g, seat));
    return act ? [act] : [];
  },
};

/** 10.5.2.I */
const fight = (g: Game, seat: Seat, at: ClearingId): Act | null =>
  battleIn(g, seat, at, (players) =>
    mostFirst(
      players,
      (x) => countAt(g, at, x, ['building']),
      (x) => countAt(g, at, x),
      (x) => pointsOf(g, x),
    ),
  );
const battles: Step = {
  law: '10.5.2',
  name: 'Battle',
  acts: (g, p) => firstAct(afterDone(ordered(g, p.seat), p), (at) => fight(g, p.seat, at)),
};

/** 10.5.3. With the Invaders card, they battle everywhere if no slot is open. */
function buildActs(g: Game, p: Progress): Act[] {
  const { seat, done } = p;
  if (done.length > 0)
    return done[0]?.startsWith('battle:')
      ? firstAct(afterDone(byPriority(g, clearingsOf(g)), p), (at) => fight(g, seat, at))
      : [];
  if (BUILDINGS.every((name) => inSupply(g, seat, name) === 0)) return [];
  const name: Building = inSupply(g, seat, 'warrior') >= PLENTY ? 'citadel' : 'market';
  const placesNow = (now: Game) => mostFirst(ruled(now, seat), (at) => warriorsAt(now, at, seat));
  const acts = orHire(g, seat, (now) =>
    inSupply(now, seat, name) === 0
      ? []
      : firstAct(placesNow(now), (at) =>
          canPlace(now, seat, name, at) ? placeAct(g, seat, name, at, 1) : null,
        ),
  );
  if (acts.length > 0) return acts;
  const places = placesNow(g);
  if (hasTrait(g, seat, 'invaders') && places.every((at) => openSlots(g, at) === 0))
    return firstAct(byPriority(g, clearingsOf(g)), (at) => fight(g, seat, at));
  return [
    {
      id: 'build:nowhere',
      action: 'score',
      label: `There is no place for a ${name}`,
      points: 1,
      run: (c) => score(c, [{ seat, points: 1, reason: 'a building they cannot place' }]),
    },
  ];
}
const build: Step = { law: '10.5.3', name: 'Build', acts: buildActs };

/** 10.5.4: a step for each, which nobody sees unless the minister is swayed. */
const duty = (minister: Minister, law: string, acts: Extract<Step, { acts: unknown }>['acts']): Step => ({
  law,
  name: nameOf(minister),
  acts: (g, p) => (has(g, p.seat, minister) ? acts(g, p) : []),
});
const marshal = duty('marshal', '10.7.2', (g, { seat, done }) => {
  if (done.length > 0 || inSupply(g, seat, 'warrior') === 0) return [];
  const sites = byPriority(g, clearingsOf(g)).filter(
    (at) => hasBuilding(g, seat, at) && canPlace(g, seat, 'warrior', at),
  );
  return firstAct(
    mostFirst(sites, (at) => -warriorsAt(g, at, seat)),
    (at) => placeAct(g, seat, 'warrior', at, 1),
  );
});
const brigadier = duty('brigadier', '10.7.4', (g, { seat, done }) => {
  const act = done.length > 0 ? null : digAct(g, seat, SMALL_PARTY, true);
  return act ? [act] : [];
});
const banker = duty('banker', '10.7.5', buildActs);
/** From the Burrow too, a clearing that they always rule (10.2.2). It has no priority, so it comes after others with as many. */
const mayor = duty('mayor', '10.7.6', (g, { seat, done }) => {
  const [at] = mostFirst([...ruled(g, seat), BURROW], (x) => warriorsAt(g, x, seat));
  if (done.length > 0 || !at || warriorsAt(g, at, seat) === 0) return [];
  return [
    {
      id: `remove:${at}`,
      action: 'remove',
      label: 'Trade a warrior for a point',
      subject: { type: 'warrior', seat },
      from: inClearing(at),
      points: 1,
      run(c) {
        payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
        score(c, [{ seat, points: 1, reason: 'the Mayor' }]);
      },
    },
  ];
});
const lord = (minister: Minister, law: string, points: (g: Game, seat: Seat) => number): Step =>
  scores(
    law,
    nameOf(minister),
    (g, seat) => (has(g, seat, minister) ? points(g, seat) : 0),
    nameOf(minister),
  );
const built = (name: Building) => (g: Game, seat: Seat) => builtOf(g, seat, name);

/** 10.6.1: lonely warriors go to a building nearby, or home. */
const rally: Step = {
  law: '10.6.1',
  name: 'Rally',
  acts(g, p) {
    const { seat } = p;
    return firstAct(afterDone(ordered(g, seat), p), (from) => {
      const count = warriorsAt(g, from, seat);
      if (count === 0 || count > LONELY || hasBuilding(g, seat, from)) return null;
      const near = adjacentTo(g, from, seat).filter((at) => at !== BURROW);
      const order = byPriority(g, clearingsOf(g));
      const [way] = mostFirst(
        waysFrom(g, seat, from).filter((x) => near.includes(endOf(x)) && hasBuilding(g, seat, endOf(x))),
        (x) => -warriorsAt(g, endOf(x), seat),
        (x) => -order.indexOf(endOf(x)),
      );
      return way ? moveAct(seat, from, way, count) : goHome(seat, from, count);
    });
  },
};
const goHome = (seat: Seat, from: ClearingId, count: number): Act => ({
  id: `home:${from}`,
  action: 'move',
  label: `${count} ${count === 1 ? 'warrior goes' : 'warriors go'} back into the Burrow`,
  subject: { type: 'warrior', seat },
  from: inClearing(from),
  to: inClearing(BURROW),
  run: (c) =>
    movePieces(c, {
      actor: seat,
      from: inClearing(from),
      to: inClearing(BURROW),
      pieces: [{ seat, kind: 'warrior', count }],
    }),
});
const regroup: Step = {
  law: '10.6.1',
  name: 'Return to the Burrow',
  acts: (g, p) =>
    firstAct(afterDone(byPriority(g, clearingsOf(g)), p), (from) => {
      const count = warriorsAt(g, from, p.seat) - GARRISON;
      return count > 0 && doesRule(g, p.seat, from) ? goHome(p.seat, from, count) : null;
    }),
};

const unswayed = (g: Game, seat: Seat): Minister[] => COURT.filter((x) => !has(g, seat, x));
/** 10.6.3 */
function nextMinister(g: Game, seat: Seat): Minister | undefined {
  const card = orderOf(g, seat);
  const suit = card === null ? null : boardSuit(card);
  const left = unswayed(g, seat);
  return left.find((x) => SUIT_OF[x] === suit) ?? left.at(-1);
}
const sway: Step = {
  law: '10.6.3',
  name: 'Sway',
  acts(g, { seat, done }) {
    const minister = nextMinister(g, seat);
    if (done.length > 0 || !minister) return [];
    return [
      {
        id: `sway:${minister}`,
        action: 'sway',
        label: `Sway the ${nameOf(minister)}`,
        run: (c) => c.emit({ type: 'faction', seat, event: { type: 'swayed', minister } }),
      },
    ];
  },
};

const script: Script = {
  birdsong: [revealStep('10.4.1'), craftStep('10.4.2'), recruit],
  daylight: [
    dig,
    battles,
    build,
    marshal,
    brigadier,
    banker,
    mayor,
    lord('earl', '10.7.7', built('citadel')),
    lord('baron', '10.7.8', built('market')),
    lord('duchess', '10.7.9', (g, seat) => (tunnelsOf(g, seat).length === TUNNEL_COUNT ? 2 : 0)),
  ],
  evening: [
    rally,
    regroup,
    scores('10.6.2', 'Score', built('market'), 'their markets'),
    sway,
    nightmareStep,
    discardStep('10.6.4'),
  ],
};

/** 10.3 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const home = atRandom(c, botCorners(c, seat));
    if (!home) throw new Error('the map has no corners');
    settle(c, seat, home);
    placePieces(c, seat, 'warrior', home, 2);
    garrison(c, seat, adjacentTo(c, home), 2);
    placePieces(c, seat, TUNNEL, home);
    for (let i = 0; i < 2; i++) {
      const card = drawInto(c, { zone: 'discard' });
      const suit = card === null ? null : boardSuit(card);
      // Nobody matches a bird.
      const minister = unswayed(c, seat).find((x) => SUIT_OF[x] === suit);
      if (minister) c.emit({ type: 'faction', seat, event: { type: 'swayed', minister } });
    }
  },
};

const ERRORS = `${ID}.errors`;
type Errors = { seat: Seat; payer: Seat | null; clearings: ClearingId[] };
/** 10.2.1: once, however many go at the same moment. */
function errors(g: Game, seat: Seat, { pieces }: Removal): Trigger[] {
  const lost = pieces.filter((p) => p.seat === seat && p.kind === 'building');
  const [first] = lost;
  if (!first) return [];
  const by = controllerOf(g.s, first.by);
  const data: Errors = {
    seat,
    payer: by === null || by === seat || isAutomaton(g, by) ? null : by,
    clearings: [...new Set(lost.map((p) => p.at))],
  };
  return [{ because: seat, kind: ERRORS, step: 'crown', data, label: 'Cost of Errors' }];
}
const suitsIn = (g: Game, clearings: ClearingId[]): CardSuit[] => [
  ...new Set(clearings.flatMap((at) => suitsOf(g, at))),
];
const costOfErrors: FrameHandler = {
  enter(c, f) {
    const { seat, payer, clearings } = f.data as Errors;
    const fits = (x: Minister) => suitsIn(c, clearings).includes(SUIT_OF[x]);
    if (f.step === 'crown') {
      if (payer !== null && hasTrait(c, seat, 'investors')) c.goto('card');
      else c.pop();
      const swayed = COURT.filter((x) => has(c, seat, x));
      const minister = swayed.findLast((x) => !hasTrait(c, seat, 'foundations') || fits(x));
      if (!minister) return;
      c.emit({ type: 'named', seat, name: 'Cost of Errors' });
      return void c.emit({ type: 'faction', seat, event: { type: 'ministerLost', minister } });
    }
    if (payer === null) return c.pop();
    const suits = suitsIn(c, clearings).join(' or ');
    const where = clearings.map((at) => placeName(c, at)).join(', ');
    const matches = (card: string) => clearings.some((at) => isOfClearing(c, card, at));
    const canPay = handOf(c, payer).some(matches);
    const asked = askForCard(c, {
      seat: payer,
      kind: ERRORS,
      lawRef: `${LAW} 10.2.1`,
      prompt: canPay
        ? `Investors: you removed a building of the Drillbit Duchy in ${where}. Discard a ${suits} or bird card. They lose a point.`
        : `Investors: you removed a building of the Drillbit Duchy in ${where}. You have no ${suits} or bird card, so they sway a minister.`,
      action: 'discard',
      verb: 'Discard',
      to: { zone: 'discard' },
      fits: matches,
      ...(canPay ? {} : { decline: 'They sway a minister', none: `You have no ${suits} or bird card.` }),
    });
    if (!asked) invest(c, f.data as Errors);
  },
  answer(c, f, _d, o) {
    const data = f.data as Errors;
    if (o.action === 'decline') return invest(c, data);
    c.pop();
    discard(c, data.payer as Seat, subjectCard(o));
    score(c, [{ seat: data.seat, points: -1, reason: 'Investors' }]);
  },
};
/** Our ruling: outside of their turn nothing is ordered, so it is the topmost of the suit. */
function invest(c: Parameters<NonNullable<FrameHandler['enter']>>[0], { seat, clearings }: Errors) {
  c.pop();
  const suits = suitsIn(c, clearings);
  const minister = unswayed(c, seat).find((x) => suits.includes(SUIT_OF[x]));
  if (!minister) return;
  c.emit({ type: 'named', seat, name: 'Investors' });
  c.emit({ type: 'faction', seat, event: { type: 'swayed', minister } });
}

export type ClockworkDuchySummary = BotChoice & {
  /** From top to bottom. */
  ministers: { id: Minister; suit: Suit; swayed: boolean }[];
  built: Record<Building, number>;
  tunnels: number;
  /** Warriors placed in the next Birdsong. */
  recruit: number;
};

const pieces = { ...duchy.pieces };

/** Law of Rootbotics 10: Drillbit Duchy. */
export const clockworkDuchy: FactionModule<Own, DrillbitEvent> = automaton<Own, DrillbitEvent>({
  id: ID,
  setupOrder: 'H',
  startsInCorner: true,
  pieces,
  ownClearing: { id: BURROW, name: 'the Burrow', nextTo: tunnelsOf },
  automaton: {
    standsFor: 'duchy',
    script,
    levels: {
      easy: 'Whenever you Recruit, instead recruit only one warrior, plus one per Mole showing, into the Burrow.',
      challenging:
        'Whenever you Recruit, instead recruit three warriors, plus one per Mole showing, into the Burrow.',
      nightmare:
        'Whenever you Recruit, instead recruit three warriors plus one per Mole showing, into the Burrow. At the end of Evening, score one victory point.',
    },
    traits: {
      foundations: {
        name: 'Foundations',
        text: 'Whenever Cost of Errors triggers, it now removes the crown from the bottommost swayed minister whose suit matches a clearing from which a building was removed.',
      },
      investors: {
        name: 'Investors',
        text: 'Whenever a human triggers Cost of Errors, they must discard a card that matches a clearing from which a Duchy building was removed. If they discard a matching card, the Duchy loses one victory point. If they cannot, the Duchy sways a minister, as in the Sway action, but the minister must also match a clearing of removal.',
      },
      overwhelm: {
        name: 'Overwhelm',
        text: 'You now Dig twice per turn, and it now requires and moves only three warriors (not four).',
      },
      invaders: {
        name: 'Invaders',
        text: 'The clearing tie for the Dig action is now “such a clearing that has the most enemy buildings, then the fewest enemy warriors.” If you cannot build because no building slots are open, battle in each clearing instead.',
      },
    },
  },
  initial: () => ({ swayed: [] }),
  setup: `${ID}.setup`,
  frames: { [`${ID}.setup`]: setup, [ERRORS]: costOfErrors },
  evolve(own, e) {
    if (e.type === 'swayed') own.swayed.push(e.minister);
    else own.swayed = own.swayed.filter((x) => x !== e.minister);
  },
  summary: (g, seat): ClockworkDuchySummary => ({
    ...choiceOf(g, seat),
    ministers: COURT.map((id) => ({ id, suit: SUIT_OF[id], swayed: has(g, seat, id) })),
    built: { citadel: builtOf(g, seat, 'citadel'), market: builtOf(g, seat, 'market') },
    tunnels: tunnelsOf(g, seat).length,
    recruit: recruitCount(g, seat),
  }),
  hooks: {
    extraHits: (g, { seat }, b) =>
      b.attacker === seat && has(g, seat, 'captain') && hasTunnel(g, seat, b.at)
        ? { name: 'their Captain', count: 1 }
        : null,
    onRemoved: (g, { seat }, removal) => errors(g, seat, removal),
  },
});
