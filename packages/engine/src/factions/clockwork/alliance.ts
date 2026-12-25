import type { Act, BotChoice, Script, Step } from '../../core/automaton.ts';
import { controllerOf } from '../../core/hirelings.ts';
import {
  type Ctx,
  clearingAt,
  type FactionModule,
  type FrameHandler,
  type Game,
  type Movement,
  type Removal,
  type Trigger,
} from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { askForCard, discard, subjectCard } from '../../rules/cards.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { payPieces, placePieces, removeAllEnemies } from '../../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  enemyPlayersOf,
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
import {
  baseName,
  baseOf,
  basesOf,
  isBase,
  isSympathetic,
  nextSympathy,
  placedOf,
  SUITS,
  sympathetic,
} from '../alliance/board.ts';
import { alliance } from '../alliance/index.ts';
import { afterDone, firstAct, placeAct } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { orderSuit } from './order.ts';
import { LAW } from './script.ts';
import { craftStep, discardStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, enemiesAt, isOrdered, mostFirst } from './targets.ts';

const ID = 'clockwork-alliance';
/** 6.5.1.II */
const POINTS_WITHOUT_ROOM = 5;

const organizesAt = (g: Game, seat: Seat): number =>
  levelOf(g, seat) === 'easy' ? 4 : isHard(g, seat) ? 2 : 3;
/** 6.2.5 */
const isMartial = (g: Game, seat: Seat, at: ClearingId): boolean =>
  !hasTrait(g, seat, 'steadfast') && enemyPlayersOf(g, seat).some((x) => warriorsAt(g, at, x) >= 3);

/** 6.5.1. Without a place for it the Alliance score instead. */
function spread(g: Game, seat: Seat, scoresPoints = true): Act {
  const next = nextSympathy(g, seat);
  const open = byPriority(g, clearingsOf(g)).filter(
    (at) => !isSympathetic(g, seat, at) && canPlace(g, seat, 'sympathy', at),
  );
  const near = open.filter(
    (at) => isOrdered(g, seat, at) && adjacentTo(g, at, seat).some((x) => isSympathetic(g, seat, x)),
  );
  const [at] =
    near.length > 0
      ? mostFirst(near, (x) => -enemiesAt(g, x, seat, ['warrior']))
      : mostFirst(open, (x) => -enemiesAt(g, x, seat));
  if (!next || !at)
    return {
      id: 'spread:nowhere',
      action: 'spread',
      label: 'There is nowhere left for sympathy',
      run: (c) => {
        if (scoresPoints) score(c, [{ seat, points: POINTS_WITHOUT_ROOM, reason: 'sympathy everywhere' }]);
      },
    };
  const points = scoresPoints ? Math.max(0, next.points - (isMartial(g, seat, at) ? 1 : 0)) : 0;
  return {
    ...placeAct(g, seat, 'sympathy', at, 1, (c) => {
      if (placePieces(c, seat, 'sympathy', at) === 0) return;
      score(c, [{ seat, points, reason: 'spreading sympathy' }]);
    }),
    label: 'Spread sympathy',
    points,
  };
}

type Site = { at: ClearingId; suit: Suit };
/** Where one of these bases could go after a revolt, the most enemy pieces first. */
function sitesOf(g: Game, seat: Seat, suits: Suit[]): Site[] {
  const left = suits.filter((suit) => inSupply(g, seat, baseName(suit)) > 0);
  const sites = byPriority(g, sympathetic(g, seat)).flatMap((at) => {
    const suit = left.find((x) => suitsOf(g, at).includes(x));
    const room = openSlots(g, at) + enemiesAt(g, at, seat, ['building']);
    return suit && room > 0 && mayChange(g, seat, at) ? [{ at, suit }] : [];
  });
  return mostFirst(sites, ({ at }) => enemiesAt(g, at, seat));
}
const revoltAt = (g: Game, seat: Seat, site: Site | undefined): Act[] =>
  site
    ? [
        {
          ...placeAct(g, seat, baseName(site.suit), site.at, 1, (c) => {
            c.emit({ type: 'named', seat, name: 'Revolt' });
            c.push(`${ID}.revolt`, 'rise', { seat, ...site });
            removeAllEnemies(c, seat, [site.at]);
          }),
          action: 'revolt',
          label: 'Revolt',
        },
      ]
    : [];

const orderedSuits = (g: Game, seat: Seat): Suit[] => SUITS.filter((x) => x === orderSuit(g, seat));
/** 6.4.3 */
const revolt: Step = {
  law: '6.4.3',
  name: 'Revolt',
  acts(g, p) {
    if (p.done.length > 0) return [];
    const [act] = revoltAt(g, p.seat, sitesOf(g, p.seat, orderedSuits(g, p.seat))[0]);
    if (!act) return [];
    return [
      {
        ...act,
        run(c) {
          p.memo.revolted = true;
          act.run(c);
        },
      },
    ];
  },
};
/** 6.4.4 */
const publicPity: Step = {
  law: '6.4.4',
  name: 'Public Pity',
  start(g, { seat, memo }) {
    const surprise = orderSuit(g, seat) === 'bird' && sitesOf(g, seat, SUITS).length > 0;
    const skips = memo.revolted || (surprise && hasTrait(g, seat, 'steadfast'));
    memo.pity = skips ? 0 : placedOf(g, seat) < 5 ? 2 : 1;
  },
  acts: (g, { seat, done, memo }) => (done.length < Number(memo.pity) ? [spread(g, seat)] : []),
};
const spreadStep: Step = {
  law: '6.5.1',
  name: 'Spread sympathy',
  acts: (g, { seat, done }) => (done.length > 0 ? [] : [spread(g, seat)]),
};
/** 6.5.2 */
const surpriseRevolt: Step = {
  law: '6.5.2',
  name: 'Surprise Revolt',
  acts: (g, { seat, done }) =>
    done.length > 0 || orderSuit(g, seat) !== 'bird' ? [] : revoltAt(g, seat, sitesOf(g, seat, SUITS)[0]),
};
/** 6.6.1: warriors go, then sympathy comes. */
const organize: Step = {
  law: '6.6.1',
  name: 'Organize',
  acts(g, p) {
    const { seat, memo } = p;
    if (memo.organized) {
      const act = spread(g, seat);
      return [
        {
          ...act,
          run(c) {
            p.done[p.done.length - 1] = memo.organized as string;
            delete memo.organized;
            act.run(c);
          },
        },
      ];
    }
    return firstAct(afterDone(byPriority(g, basesOf(g, seat)), p), (at): Act | null => {
      const count = warriorsAt(g, at, seat);
      if (count < organizesAt(g, seat)) return null;
      return {
        id: `organize:${at}`,
        action: 'organize',
        label: 'Organize',
        subject: { type: 'warrior', seat },
        from: { at: 'clearing', clearing: at },
        run(c) {
          memo.organized = `organize:${at}`;
          payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count, at }]);
        },
      };
    });
  },
};
/** 6.6.2 */
const recruit: Step = {
  law: '6.6.2',
  name: 'Recruit',
  acts(g, p) {
    const { seat } = p;
    if (inSupply(g, seat, 'warrior') === 0) return [];
    return firstAct(afterDone(byPriority(g, basesOf(g, seat)), p), (at) =>
      canPlace(g, seat, 'warrior', at) ? placeAct(g, seat, 'warrior', at, 1) : null,
    );
  },
};
const wildfire: Step = {
  law: '3.3.2',
  name: 'Wildfire',
  acts: (g, { seat, done }) =>
    done.length > 0 || !hasTrait(g, seat, 'wildfire') || !nextSympathy(g, seat)
      ? []
      : [spread(g, seat, false)],
};

const script: Script = {
  birdsong: [revealStep('6.4.1'), craftStep('6.4.2'), revolt, publicPity],
  daylight: [spreadStep, surpriseRevolt],
  evening: [organize, recruit, wildfire, nightmareStep, discardStep('6.6.3')],
};

/** 6.4.3, 6.5.2: once everything that the removal set off is over. */
const rise: FrameHandler = {
  enter(c, f) {
    const { seat, at, suit } = f.data as Site & { seat: Seat };
    c.pop();
    placePieces(c, seat, baseName(suit), at);
  },
};

type Outrage = { seat: Seat; payer: Seat; clearings: ClearingId[] };
const OUTRAGE = `${ID}.outrage`;
const outrageFor = (g: Game, seat: Seat, payer: Seat | null, clearings: ClearingId[]): Trigger[] =>
  payer === null || payer === seat || isAutomaton(g, payer)
    ? []
    : [
        {
          because: seat,
          kind: OUTRAGE,
          step: 'next',
          data: { seat, payer, clearings } satisfies Outrage,
          label: 'Automated Outrage',
        },
      ];
/** 6.2.3: only people pay. */
const atRemoval = (g: Game, seat: Seat, { pieces }: Removal): Trigger[] =>
  [
    ...Map.groupBy(
      pieces.filter((p) => p.seat === seat && p.name === 'sympathy' && p.by !== seat),
      (p) => controllerOf(g.s, p.by),
    ),
  ].flatMap(([payer, tokens]) =>
    outrageFor(
      g,
      seat,
      payer,
      tokens.map((p) => p.at),
    ),
  );
function atMove(g: Game, seat: Seat, { to, pieces }: Movement): Trigger[] {
  const at = clearingAt(to);
  if (at === null || !isSympathetic(g, seat, at)) return [];
  const movers = new Set(pieces.filter((p) => p.kind === 'warrior').map((p) => controllerOf(g.s, p.seat)));
  return [...movers].flatMap((payer) => outrageFor(g, seat, payer, [at]));
}
const outrage: FrameHandler = {
  enter(c, f) {
    const { payer, clearings } = f.data as Outrage;
    const [at] = clearings;
    if (at === undefined) return c.pop();
    const suits = suitsOf(c, at).join(' or ');
    const fits = (card: string) => isOfClearing(c, card, at);
    const canPay = handOf(c, payer).some(fits);
    const asked = askForCard(c, {
      seat: payer,
      kind: OUTRAGE,
      lawRef: `${LAW} 6.2.3`,
      prompt: canPay
        ? `Outrage in ${placeName(c, at)}! Discard a ${suits} or bird card.`
        : `Outrage in ${placeName(c, at)}! You have no ${suits} or bird card, so the Alliance score a point.`,
      action: 'discard',
      verb: 'Discard',
      to: { zone: 'discard' },
      fits,
      ...(canPay ? {} : { decline: 'Give them the point', none: `You have no ${suits} or bird card.` }),
    });
    if (!asked) unpaid(c, f.data as Outrage);
  },
  answer(c, f, _d, o) {
    const data = f.data as Outrage;
    if (o.action === 'decline') return unpaid(c, data);
    goOn(c, data);
    discard(c, data.payer, subjectCard(o));
  },
};
const goOn = (c: Ctx, data: Outrage) => c.goto('next', { ...data, clearings: data.clearings.slice(1) });
function unpaid(c: Ctx, data: Outrage) {
  goOn(c, data);
  score(c, [{ seat: data.seat, points: 1, reason: 'Outrage' }]);
}

const CRACKDOWN = `${ID}.crackdown`;
type Crackdown = { seat: Seat; suits: Suit[] };
/** 6.2.4. Our ruling: the Alliance do this themselves, so nobody scores for it or suffers Outrage. */
const crackdown: FrameHandler = {
  enter(c, f) {
    const { seat, suits } = f.data as Crackdown;
    c.pop();
    const lost = sympathetic(c, seat).filter((at) => suitsOf(c, at).some((x) => suits.includes(x as Suit)));
    if (lost.length === 0) return;
    c.emit({ type: 'named', seat, name: 'Crackdown' });
    payPieces(
      c,
      lost.map((at) => ({ seat, kind: 'token', name: 'sympathy', count: 1, at })),
    );
  },
};

export type ClockworkAllianceSummary = BotChoice & {
  bases: Record<Suit, ClearingId | null>;
  sympathy: number;
  /** What the next sympathy scores, or null if all are on the map. */
  next: number | null;
};

const { sympathy } = alliance.pieces;
const bases = Object.fromEntries(SUITS.map((suit) => [baseName(suit), alliance.pieces[baseName(suit)]]));
if (!sympathy) throw new Error('the Alliance have other pieces');

/** Law of Rootbotics 6: Automated Alliance. */
export const clockworkAlliance: FactionModule = automaton({
  id: ID,
  setupOrder: 'C',
  pieces: {
    warrior: { kind: 'warrior', count: 10 },
    sympathy,
    ...(bases as FactionModule['pieces']),
  },
  automaton: {
    standsFor: 'alliance',
    script,
    levels: {
      easy: 'Organize if there are four or more warriors in the clearing.',
      challenging: 'Organize if there are two or more warriors in the clearing.',
      nightmare:
        'Organize if there are two or more warriors in the clearing. At the end of the evening, score one victory point.',
    },
    traits: {
      informants: {
        name: 'Informants',
        text: 'Defenseless sympathy tokens benefit from Automated Ambush when attacked.',
      },
      popularity: {
        name: 'Popularity',
        text: 'Destroying sympathy tokens grants no victory points for your opponents.',
      },
      steadfast: {
        name: 'Steadfast',
        text: 'Skip Public Pity if Surprise Revolt will happen this turn. (Take only one of these actions each turn.) Ignore Martial Law.',
      },
      veterans: {
        name: 'Veterans',
        text: 'In battle as defender, you use the higher roll and the attacker uses the lower roll.',
      },
      wildfire: {
        name: 'Wildfire',
        text: 'At the end of evening, Spread Sympathy. Do not score points for placing this sympathy token.',
      },
    },
  },
  initial: () => null,
  frames: { [`${ID}.revolt`]: rise, [OUTRAGE]: outrage, [CRACKDOWN]: crackdown },
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  summary: (g, seat): ClockworkAllianceSummary => ({
    ...choiceOf(g, seat),
    bases: Object.fromEntries(
      SUITS.map((suit) => [suit, baseOf(g, seat, suit) ?? null]),
    ) as ClockworkAllianceSummary['bases'],
    sympathy: placedOf(g, seat),
    next: nextSympathy(g, seat)?.points ?? null,
  }),
  hooks: {
    extraHits(g, { seat }, b) {
      if (b.defender !== seat) return null; // 6.2.2
      const isManned = warriorsAt(g, b.at, seat) > 0;
      const isInformed = hasTrait(g, seat, 'informants') && isSympathetic(g, seat, b.at);
      return isManned || isInformed ? { name: 'their Automated Ambush', count: 1 } : null;
    },
    takesHighRoll: (g, { seat }, b) =>
      b.defender === seat && hasTrait(g, seat, 'veterans') ? 'their Veterans' : undefined,
    scoresNothing: (g, { seat }) => (hasTrait(g, seat, 'popularity') ? ['sympathy'] : []),
    onMoved: (g, { seat }, movement) => atMove(g, seat, movement),
    onRemoved(g, { seat }, removal) {
      const lost = removal.pieces.filter((p) => p.seat === seat && isBase(p.name));
      const suits = SUITS.filter((suit) => lost.some((p) => p.name === baseName(suit)));
      const last: Trigger[] =
        lost.length > 0
          ? [
              {
                because: seat,
                kind: CRACKDOWN,
                step: 'start',
                data: { seat, suits } satisfies Crackdown,
                label: 'Crackdown',
              },
            ]
          : [];
      return [...atRemoval(g, seat, removal), ...last];
    },
  },
});
