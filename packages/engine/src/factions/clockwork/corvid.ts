import type { Act, BotChoice, Progress, Script, Step } from '../../core/automaton.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FactionModule, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { discardAtRandom } from '../../rules/cards.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { inClearing, isTripped, payPieces, placePieces, removePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  enemyPlayersOf,
  handOf,
  inSupply,
  isPresent,
  mayChange,
  placeName,
  printedSuit,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { blast } from '../corvid/blast.ts';
import { PLOT, PLOTS, type Plot } from '../corvid/board.ts';
import { corvid } from '../corvid/index.ts';
import { say } from '../corvid/plots.ts';
import { snare, snared } from '../corvid/snare.ts';
import { type CorvidEvent, countUp, faceDown, faceUp, type Own, plotAt, plotsLeft } from '../corvid/state.ts';
import { afterDone, battleIn, endOf, firstAct, moveAct, placeAct, scores, waysFrom } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { LAW } from './script.ts';
import { craftStep, discardStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, countAt, isOrdered, mostFirst, pointsOf } from './targets.ts';

const ID = 'clockwork-corvid';
/** 11.4.3 */
const RECRUITS_IN = 2;
/** 11.5.1, 11.5.2, 11.5.4 */
const [FIGHTING, STAYING, THICK] = [2, 2, 3];

const ordered = (g: Game, seat: Seat): ClearingId[] =>
  byPriority(
    g,
    clearingsOf(g).filter((at) => isOrdered(g, seat, at)),
  );
const hasPlot = (g: Game, seat: Seat, at: ClearingId): boolean => plotAt(g, seat, at) !== undefined;
const warriorsIn = (g: Game, seat: Seat) => (at: ClearingId) => warriorsAt(g, at, seat);

/** Those in the supply, one entry for each. */
const supplyOf = (g: Game, seat: Seat): Plot[] => {
  const left = plotsLeft(g, seat);
  return PLOTS.flatMap((plot) => Array<Plot>(left[plot]).fill(plot));
};
const drawPlot = (c: Ctx, seat: Seat): Plot | undefined => {
  const all = supplyOf(c, seat);
  return all.length > 0 ? all[c.random(all.length)] : undefined;
};

/** A random plot, face down, for a warrior from there. Nobody knows which it is. */
function plotIn(g: Game, seat: Seat, places: ClearingId[]): Act[] {
  const open = places.filter(
    (at) => !hasPlot(g, seat, at) && warriorsAt(g, at, seat) > 0 && canPlace(g, seat, PLOT, at),
  );
  if (inSupply(g, seat, PLOT) === 0) return [];
  return firstAct(mostFirst(open, warriorsIn(g, seat)), (at) => ({
    ...placeAct(g, seat, PLOT, at, 1, (c) => {
      if (isTripped(c, seat, at)) return;
      const plot = drawPlot(c, seat);
      if (!plot) return;
      payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
      say(c, seat, { type: 'plotted', at, plot, turn: c.s.turn.number });
      placePieces(c, seat, PLOT, at);
    }),
    label: 'Place a plot face down',
    costs: [{ subject: { type: 'warrior', seat }, from: inClearing(at), count: 1 }],
  }));
}
const thicken = (g: Game, seat: Seat): Act[] =>
  plotIn(
    g,
    seat,
    byPriority(
      g,
      clearingsOf(g).filter((at) => warriorsAt(g, at, seat) >= THICK),
    ),
  );

const recruitsOf = (g: Game, seat: Seat): number =>
  levelOf(g, seat) === 'easy' ? 1 : isHard(g, seat) ? 3 : 2;
type Muster = { at: ClearingId; left: number };
/** 11.4.3. If the warriors run out, The Plot Thickens comes in between. */
const recruit: Step = {
  law: '11.4.3',
  name: 'Recruit',
  start: (_g, { memo }) => {
    memo.musters = [];
  },
  acts(g, { seat, memo }) {
    const musters = memo.musters as Muster[];
    const now = musters.find((x) => x.left > 0);
    const open = ordered(g, seat).filter(
      (at) => canPlace(g, seat, 'warrior', at) && !musters.some((x) => x.at === at),
    );
    const [next] = mostFirst(open, (at) => (hasPlot(g, seat, at) ? 0 : 1), warriorsIn(g, seat));
    const muster =
      now ?? (next && musters.length < RECRUITS_IN ? { at: next, left: recruitsOf(g, seat) } : null);
    if (!muster) return [];
    const { at, left } = muster;
    const count = Math.min(left, inSupply(g, seat, 'warrior'));
    if (count === 0) return thicken(g, seat);
    return [
      placeAct(g, seat, 'warrior', at, count, (c) => {
        memo.musters = [...musters.filter((x) => x.at !== at), { at, left: left - count }];
        placePieces(c, seat, 'warrior', at, count);
      }),
    ];
  },
};

/** 11.4.4 */
const flip: Step = {
  law: '11.4.4',
  name: 'Flip plots',
  acts: (g, p) =>
    firstAct(afterDone(byPriority(g, clearingsOf(g)), p), (at) =>
      plotAt(g, p.seat, at)?.isUp !== false || !mayChange(g, p.seat, at)
        ? null
        : {
            id: `flip:${at}`,
            action: 'flip',
            label: 'Flip the plot',
            subject: { type: 'piece', seat: p.seat, kind: 'token', name: PLOT },
            to: inClearing(at),
            points: faceUp(g, p.seat).length + 1,
            run: (c) => c.push(FLIP, 'guess', { seat: p.seat, at } satisfies Flip),
          },
    ),
};

/** 11.5.1 */
const battles: Step = {
  law: '11.5.1',
  name: 'Battle',
  acts: (g, p) =>
    firstAct(afterDone(ordered(g, p.seat), p), (at) =>
      warriorsAt(g, at, p.seat) < FIGHTING
        ? null
        : battleIn(g, p.seat, at, (players) =>
            mostFirst(
              players,
              (x) => countAt(g, at, x, ['building', 'token']),
              (x) => pointsOf(g, x),
            ),
          ),
    ),
};
/** 11.5.2 */
const move: Step = {
  law: '11.5.2',
  name: 'Move',
  acts(g, p) {
    const { seat } = p;
    const lowest = byPriority(g, clearingsOf(g), 'lowest');
    return firstAct(afterDone(ordered(g, seat), p), (from) => {
      const count = warriorsAt(g, from, seat) - STAYING;
      if (count <= 0 || !plotAt(g, seat, from)?.isUp) return null;
      const ways = waysFrom(g, seat, from);
      const free = ways.filter((x) => !hasPlot(g, seat, endOf(x)));
      const [way] =
        free.length > 0
          ? mostFirst(
              free,
              (x) => warriorsAt(g, endOf(x), seat),
              (x) => lowest.indexOf(endOf(x)),
            )
          : mostFirst(ways, (x) => -lowest.indexOf(endOf(x)));
      return way && moveAct(seat, from, way, count);
    });
  },
};
/** 11.5.3 */
const plot: Step = {
  law: '11.5.3',
  name: 'Plot',
  acts: (g, { seat, done }) =>
    done.length >= (hasTrait(g, seat, 'mastermind') ? 2 : 1) ? [] : plotIn(g, seat, ordered(g, seat)),
};
/** 11.5.4 */
const thickens: Step = {
  law: '11.5.4',
  name: 'The Plot Thickens',
  acts: (g, { seat, done }: Progress) => (done.length > 0 ? [] : thicken(g, seat)),
};

const script: Script = {
  birdsong: [revealStep('11.4.1'), craftStep('11.4.2'), recruit, flip],
  daylight: [battles, move, plot, thickens],
  evening: [
    scores('11.6.1', 'Score', (g, seat) => countUp(g, seat, 'extortion'), 'extortion'),
    nightmareStep,
    discardStep('11.6.2'),
  ],
};

const FLIP = `${ID}.flip`;
type Flip = { seat: Seat; at: ClearingId; guesser?: Seat };
/** The Gamble card asks the person with the most pieces there first. */
function guesserAt(g: Game, seat: Seat, at: ClearingId): Seat | undefined {
  const people = enemyPlayersOf(g, seat).filter((x) => !isAutomaton(g, x) && isPresent(g, at, x));
  return hasTrait(g, seat, 'gamble') ? mostFirst(people, (x) => countAt(g, at, x))[0] : undefined;
}
const NAMES: Record<Plot, string> = { bomb: 'Bomb', snare: 'Snare', extortion: 'Extortion', raid: 'Raid' };
/** Whether nothing comes of it because somebody has guessed it. */
function turnOver(c: Ctx, { seat, at }: Flip): Plot | null {
  const there = plotAt(c, seat, at);
  if (!there || there.isUp) return null;
  say(c, seat, { type: 'flipped', at, plot: there.plot });
  score(c, [{ seat, points: faceUp(c, seat).length, reason: 'face-up plots' }]);
  return there.plot;
}
const flipping: FrameHandler = {
  enter(c, f) {
    const data = f.data as Flip;
    const { seat, at } = data;
    if (f.step === 'guess') {
      const guesser = guesserAt(c, seat, at);
      if (guesser === undefined) return c.goto('flip', data);
      return c.ask({
        seat: guesser,
        kind: FLIP,
        lawRef: `${LAW} 3.3.2`,
        prompt: `Gamble: the Cogwheel Corvids flip their plot in ${placeName(c, at)}. Guess which it is. If you are right, nothing happens and you remove it. If not, they score a point.`,
        options: PLOTS.map((x): Option => ({ id: `guess:${x}`, action: `guess-${x}`, label: NAMES[x] })),
        unavailable: [],
      });
    }
    if (f.step === 'flip') {
      const flipped = turnOver(c, data);
      if (flipped === 'bomb' || (flipped && hasTrait(c, seat, 'vendetta'))) return c.goto('blast', data);
      c.pop();
      if (flipped === 'extortion') extort(c, seat, at);
      return;
    }
    if (f.step === 'blast') {
      c.goto('swap', data);
      c.emit({ type: 'named', seat, name: 'Bomb' });
      return blast(c, seat, at);
    }
    // 11.7.1
    c.pop();
    const next = drawPlot(c, seat);
    if (next && plotAt(c, seat, at)) say(c, seat, { type: 'replaced', at, plot: next });
  },
  answer(c, f, { seat: by }, o) {
    const data = f.data as Flip;
    const { seat, at } = data;
    if (o.action !== `guess-${plotAt(c, seat, at)?.plot}`) {
      c.goto('flip', data);
      return score(c, [{ seat, points: 1, reason: 'a wrong guess' }]);
    }
    c.pop();
    turnOver(c, data);
    removePieces(c, 'effect', [{ seat, kind: 'token', name: PLOT, count: 1, at, by }]);
  },
};
/** 11.7.3 */
function extort(c: Ctx, seat: Seat, at: ClearingId) {
  for (const enemy of enemyPlayersOf(c, seat))
    if (isPresent(c, at, enemy) && handOf(c, enemy).length > 0) discardAtRandom(c, enemy);
}

const LOST = `${ID}.lost`;
type Loss = { seat: Seat; at: ClearingId };
const losses = (g: Game, seat: Seat, { pieces }: Removal): Trigger[] =>
  pieces
    .filter((p) => p.seat === seat && p.name === PLOT && plotAt(g, seat, p.at))
    .map(({ at }) => ({
      because: seat,
      kind: LOST,
      step: 'start',
      data: { seat, at } satisfies Loss,
      label: `Loss of the plot in ${placeName(g, at)}`,
    }));
/** 11.7.4, and the Backup Plans card. */
const lost: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as Loss;
    c.pop();
    const gone = plotAt(c, seat, at)?.plot;
    if (!gone) return;
    say(c, seat, { type: 'plotLost', at, plot: gone });
    if (hasTrait(c, seat, 'backup-plans')) {
      c.emit({ type: 'named', seat, name: 'Backup Plans' });
      placePieces(c, seat, 'warrior', at);
    }
    if (gone !== 'raid') return;
    c.emit({ type: 'named', seat, name: 'Raid' });
    for (const next of byPriority(c, adjacentTo(c, at))) placePieces(c, seat, 'warrior', next);
  },
};

/** 11.3.2 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const taken: ClearingId[] = [];
    for (const suit of ['fox', 'rabbit', 'mouse'] as const) {
      const at = byPriority(c, clearingsOf(c), 'lowest').find(
        (x) => !taken.includes(x) && printedSuit(c, x) === suit && canPlace(c, seat, 'warrior', x),
      );
      if (!at) continue;
      taken.push(at);
      placePieces(c, seat, 'warrior', at);
    }
  },
};

export type ClockworkCorvidSummary = BotChoice & {
  up: Record<ClearingId, Plot>;
  down: ClearingId[];
  /** Plots in the supply. */
  left: number;
  /** Points for the next plot they flip. */
  points: number;
  /** Points in the next Evening. */
  extortion: number;
  /** Warriors in each of two clearings. */
  recruit: number;
};

/** Law of Rootbotics 11: Cogwheel Corvids. */
export const clockworkCorvid: FactionModule<Own, CorvidEvent> = automaton<Own, CorvidEvent>({
  id: ID,
  setupOrder: 'I',
  pieces: { ...corvid.pieces },
  automaton: {
    standsFor: 'corvid',
    script,
    levels: {
      easy: 'Whenever you Recruit, instead place only one warrior in each of two ordered clearings.',
      challenging: 'Whenever you Recruit, instead place three warriors in each of two ordered clearings.',
      nightmare:
        'Whenever you Recruit, instead place three warriors in each of two ordered clearings. At the end of Evening, score one victory point.',
    },
    traits: {
      gamble: {
        name: 'Gamble',
        text: 'Whenever a plot would be flipped, the human with the most faction pieces in the clearing must first guess the plot type. If they’re correct, the plot flips and scores but does not resolve its When Flipped effect. Then they remove the plot (scoring a point). If they’re incorrect, you score one victory point.',
      },
      'backup-plans': {
        name: 'Backup Plans',
        text: 'Whenever a plot token is removed, place a warrior in the clearing from which the plot was removed.',
      },
      mastermind: { name: 'Mastermind', text: 'You now Plot twice per turn.' },
      vendetta: {
        name: 'Vendetta',
        text: 'Whenever any plot token is flipped, it has the When Flipped effect of a Bomb plot.',
      },
    },
  },
  initial: corvid.initial,
  setup: `${ID}.setup`,
  frames: { [`${ID}.setup`]: setup, [FLIP]: flipping, [LOST]: lost },
  evolve: corvid.evolve,
  redact: corvid.redact as NonNullable<FactionModule<Own, CorvidEvent>['redact']>,
  ...(corvid.reveals && { reveals: corvid.reveals }),
  ...(corvid.faceOf && { faceOf: corvid.faceOf }),
  ...(corvid.imagined && { imagined: corvid.imagined }),
  summary: (g, seat): ClockworkCorvidSummary => ({
    ...choiceOf(g, seat),
    up: Object.fromEntries(faceUp(g, seat).map((at) => [at, plotAt(g, seat, at)?.plot as Plot])),
    down: faceDown(g, seat),
    left: inSupply(g, seat, PLOT),
    points: faceUp(g, seat).length + 1,
    extortion: countUp(g, seat, 'extortion'),
    recruit: recruitsOf(g, seat),
  }),
  hooks: {
    movesWithoutRule: () => true, // 11.2.1
    // 11.2.2
    extraHits: (g, { seat }, b) =>
      b.defender === seat && plotAt(g, seat, b.at)?.isUp === false
        ? { name: 'Embedded Agents', count: 1 }
        : null,
    forbidsPlacing: snare,
    forbidsLeaving: snare,
    tripsBots: snared,
    onRemoved: (g, { seat }, removal) => losses(g, seat, removal),
  },
});
