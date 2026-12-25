import type { Level, Script, Step } from '../../core/automaton.ts';
import type { FactionModule, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  inSupply,
  oppositeOf,
  ruledBy,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { garrison, openCorners } from '../corners.ts';
import { BUILDINGS, type Building, builtOf, keepOf } from '../marquise/board.ts';
import { marquise } from '../marquise/index.ts';
import { afterDone, battleIn, endOf, firstAct, moveAct, placeAct, waysFrom } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, discardOrder, orderOf, orderSuit, revealOrder } from './order.ts';
import { restart } from './script.ts';
import { orHire } from './services.ts';
import { atRandom } from './setup.ts';
import { craftStep, discardStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, countAt, enemiesAt, isOrdered, mostFirst, pointsOf } from './targets.ts';

const ID = 'clockwork-marquise';
/** By the buildings on the map: the rightmost empty space of a track, whose first one starts empty (4.3.5). */
const POINTS = [0, 1, 2, 3, 4, 5];
/** 4.5.3 and 4.6.1. */
const OF_SUIT: Record<string, Building> = { fox: 'sawmill', rabbit: 'workshop', mouse: 'recruiter' };
/** 4.7.3: which wins a tie. */
const TIES: Building[] = ['sawmill', 'recruiter', 'workshop'];
/** 4.5.4 */
const STAYING = 3;
/** 4.5.5 */
const EXPANDS_UP_TO = 5;
/** Our ruling: it gives up after so many order cards, in case it can never build again. */
const MOST_EXPANSIONS = 8;

const isEscalated = (g: Game, seat: Seat): boolean => orderSuit(g, seat) === 'bird'; // 4.7
const orderedPlaces = (g: Game, seat: Seat): ClearingId[] =>
  byPriority(
    g,
    clearingsOf(g).filter((at) => isOrdered(g, seat, at)),
  );
const pointsFor = (g: Game, seat: Seat, name: Building): number => POINTS[builtOf(g, seat, name) - 1] ?? 0;
const inHighest = (g: Game, places: ClearingId[]) => byPriority(g, places);

/** The defender has the most pieces there, then the most points. */
const fight = (g: Game, seat: Seat, at: ClearingId) =>
  battleIn(g, seat, at, (players) =>
    mostFirst(
      players,
      (x) => countAt(g, at, x),
      (x) => pointsOf(g, x),
    ),
  );

/** 4.5.1, 4.7.1. Every clearing matches a bird. */
const battles: Step = {
  law: '4.5.1',
  name: 'Battle',
  acts: (g, p) => firstAct(afterDone(orderedPlaces(g, p.seat), p), (at) => fight(g, p.seat, at)),
};

type Recruits = { at: ClearingId; count: number }[];
/** 4.5.2 and 4.7.2, with what the difficulty and Iron Will change about it. */
function recruitsOf(g: Game, seat: Seat): { count: number; to: Recruits } {
  const count =
    (levelOf(g, seat) === 'easy' ? 2 : 4) * (isEscalated(g, seat) && hasTrait(g, seat, 'iron-will') ? 2 : 1);
  const open = ruledBy(g, seat).filter((at) => canPlace(g, seat, 'warrior', at));
  const places = isEscalated(g, seat)
    ? byPriority(g, open, 'lowest').slice(0, 2)
    : inHighest(
        g,
        open.filter((at) => isOrdered(g, seat, at)),
      );
  const to = places.map((at, i) => ({
    at,
    count: Math.floor(count / places.length) + (i < count % places.length ? 1 : 0),
  }));
  return { count, to: to.filter((x) => x.count > 0) };
}
const recruit: Step = {
  law: '4.5.2',
  name: 'Recruit',
  acts(g, { seat, done }) {
    if (done.length > 0) return [];
    const { count, to } = recruitsOf(g, seat);
    const left = inSupply(g, seat, 'warrior');
    const placed = to.length > 0 ? Math.min(count, left) : 0;
    const missing = hasTrait(g, seat, 'overwhelming') ? Math.floor((count - placed) / 2) : 0;
    if (placed === 0 && missing === 0) return [];
    return [
      {
        id: 'recruit',
        action: 'recruit',
        label: `Recruit ${placed}`,
        subject: { type: 'warrior', seat },
        run(c) {
          for (const { at, count: n } of to) placePieces(c, seat, 'warrior', at, n);
          if (missing > 0) score(c, [{ seat, points: missing, reason: 'Overwhelming' }]);
        },
      },
    ];
  },
};
/** The challenging and nightmare cards. */
const reinforce: Step = {
  law: '3.3.1',
  name: 'Challenging',
  acts(g, { seat, done }) {
    if (done.length > 0 || !isHard(g, seat) || inSupply(g, seat, 'warrior') === 0) return [];
    const open = ruledBy(g, seat).filter((at) => isOrdered(g, seat, at) && canPlace(g, seat, 'warrior', at));
    return firstAct(inHighest(g, open), (at) => placeAct(g, seat, 'warrior', at, 2));
  },
};

/** 4.5.3, 4.7.3. */
const build: Step = {
  law: '4.5.3',
  name: 'Build',
  acts(g, p) {
    const { seat, done, memo } = p;
    const suit = orderSuit(g, seat);
    if (done.length > 0 || suit === null) return [];
    const name = OF_SUIT[suit] ?? (mostFirst(TIES, (x) => builtOf(g, seat, x))[0] as Building);
    if (inSupply(g, seat, name) === 0) return [];
    return orHire(g, seat, (now) =>
      firstAct(
        mostFirst(inHighest(now, ruledBy(now, seat)), (at) => warriorsAt(now, at, seat)).filter((at) =>
          canPlace(now, seat, name, at),
        ),
        (at) =>
          placeAct(g, seat, name, at, 1, (c) => {
            if (placePieces(c, seat, name, at) > 0) memo.built = true;
          }),
      ),
    );
  },
};

const toMostEnemies = (g: Game, seat: Seat, from: ClearingId) => {
  const ways = waysFrom(g, seat, from);
  const order = inHighest(g, clearingsOf(g));
  return mostFirst(
    ways,
    (way) => enemiesAt(g, endOf(way), seat),
    (way) => -order.indexOf(endOf(way)),
  )[0];
};
/** 4.5.4, 4.7.4. Warriors who came here in this step don't go on. */
const move: Step = {
  law: '4.5.4',
  name: 'Move',
  start(g, p) {
    p.memo.armies = Object.fromEntries(clearingsOf(g).map((at) => [at, warriorsAt(g, at, p.seat)]));
    p.memo.reached = [];
  },
  acts(g, p) {
    const { seat, memo } = p;
    const armies = memo.armies as Record<ClearingId, number>;
    const reached = memo.reached as ClearingId[];
    return firstAct(afterDone(orderedPlaces(g, seat), p), (from) => {
      const count = Math.min(armies[from] ?? 0, warriorsAt(g, from, seat)) - STAYING;
      const way = count > 0 ? toMostEnemies(g, seat, from) : undefined;
      return way && moveAct(seat, from, way, count, () => void reached.push(endOf(way)));
    });
  },
};
/** 4.7.4: "Then battle in each clearing you moved into." */
const battleAfterMoving: Step = {
  law: '4.7.4',
  name: 'Battle where it moved',
  acts(g, p) {
    if (!isEscalated(g, p.seat)) return [];
    const reached = [...new Set(p.memo.reached as ClearingId[])];
    return firstAct(afterDone(inHighest(g, reached), p), (at) => fight(g, p.seat, at));
  },
};
const blitz: Step = {
  law: '3.3.2',
  name: 'Blitz',
  acts(g, { seat, done, memo }) {
    if (!hasTrait(g, seat, 'blitz')) return [];
    if (done.length === 0) {
      const quiet = ruledBy(g, seat).filter((at) => enemiesAt(g, at, seat) === 0);
      const [from] = inHighest(g, quiet);
      const count = from ? warriorsAt(g, from, seat) - 1 : 0;
      const way = from && count > 0 ? toMostEnemies(g, seat, from) : undefined;
      if (!from || !way) return [];
      const remember = () => {
        memo.blitz = endOf(way);
      };
      return [moveAct(seat, from, way, count, remember)];
    }
    const act = done.length === 1 ? fight(g, seat, memo.blitz as ClearingId) : null;
    return act ? [act] : [];
  },
};

/** 4.5.5. The Law has it only in the usual Daylight, not in the escalated one. */
const expand: Step = {
  law: '4.5.5',
  name: 'Expand',
  acts(g, p) {
    const { seat, memo } = p;
    const times = Number(memo.expansions ?? 0);
    const most = hasTrait(g, seat, 'overwhelming') ? 1 : MOST_EXPANSIONS;
    const built = BUILDINGS.reduce((n, name) => n + builtOf(g, seat, name), 0);
    const isStuck =
      inSupply(g, seat, 'warrior') === marquise.pieces.warrior?.count && ruledBy(g, seat).length === 0;
    if (isEscalated(g, seat) || memo.built || built > EXPANDS_UP_TO || times >= most || isStuck) return [];
    return [
      {
        id: 'expand',
        action: 'reveal',
        label: 'Reveal another order card',
        from: { at: 'deck' },
        run(c) {
          discardOrder(c, seat);
          revealOrder(c, seat);
          memo.expansions = times + 1;
          restart(p);
          c.goto('start', p);
        },
      },
    ];
  },
};

/** 4.6.1 */
const scoreTrack: Step = {
  law: '4.6.1',
  name: 'Score',
  does(c, { seat }) {
    const card = orderOf(c, seat);
    const points = card === null ? 0 : trackPoints(c, seat, boardSuit(card));
    if (points > 0) score(c, [{ seat, points, reason: 'their buildings' }]);
  },
};
const trackPoints = (g: Game, seat: Seat, suit: string): number =>
  Math.max(
    ...BUILDINGS.filter((name) => suit === 'bird' || OF_SUIT[suit] === name).map((name) =>
      pointsFor(g, seat, name),
    ),
    0,
  );

const script: Script = {
  birdsong: [revealStep('4.4.1'), craftStep('4.4.2')],
  daylight: [battles, recruit, reinforce, build, move, battleAfterMoving, blitz, expand],
  evening: [scoreTrack, nightmareStep, discardStep('4.6.2')],
};

/** 4.3: chance decides on everything that the Marquise chooses. */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'buildings') {
      c.pop();
      const keep = keepOf(c, seat);
      if (!keep) return;
      const sites = c.shuffle([keep, ...adjacentTo(c, keep)]);
      for (const name of BUILDINGS) {
        const i = sites.findIndex((at) => canPlace(c, seat, name, at));
        const [at] = i < 0 ? [] : sites.splice(i, 1);
        if (at) placePieces(c, seat, name, at);
      }
      return;
    }
    const home = atRandom(c, openCorners(c, seat));
    if (!home) throw new Error('the map has no corners');
    c.goto('buildings');
    c.emit({ type: 'startingClearing', seat, at: home });
    placePieces(c, seat, 'keep', home);
    const opposite = oppositeOf(c, home);
    garrison(
      c,
      seat,
      clearingsOf(c).filter((at) => at !== opposite),
      1,
    );
    placePieces(c, seat, 'warrior', home);
  },
};

export type ClockworkMarquiseSummary = {
  level: Level;
  traits: string[];
  /** Buildings on the map, and what the track scores now. */
  tracks: Record<Building, { built: number; points: number }>;
  keep: ClearingId | null;
};

const { warrior, keep, sawmill, workshop, recruiter } = marquise.pieces;
if (!warrior || !keep || !sawmill || !workshop || !recruiter)
  throw new Error('the Marquise has other pieces');

/** Law of Rootbotics 4: Mechanical Marquise 2.0. */
export const clockworkMarquise: FactionModule = automaton({
  id: ID,
  setupOrder: 'A',
  startsInCorner: true,
  pieces: { warrior, keep, sawmill, workshop, recruiter },
  automaton: {
    standsFor: 'marquise',
    script,
    levels: {
      easy: 'Recruit two warriors during the recruit action.',
      challenging:
        'After recruiting, place two warriors in the highest priority clearing you rule matching the order card.',
      nightmare:
        'After recruiting, place two warriors in the highest priority clearing you rule matching the order card. At the end of the evening, score one victory point.',
    },
    traits: {
      blitz: {
        name: 'Blitz',
        text: 'After your move action select the highest priority clearing you rule without any enemy pieces. Move all but one warrior from the clearing and battle in the destination if opponents are present.',
      },
      fortified: {
        name: 'Fortified',
        text: 'Opponents require two hits to destroy each of your buildings. Assigning a single hit to a building has no effect.',
      },
      hospitals: {
        name: 'Hospitals',
        text: 'After each battle as defender in which you lost at least two warriors, immediately recruit two warriors in the clearing with the keep token.',
      },
      'iron-will': {
        name: 'Iron Will',
        text: 'In Escalated Daylight, recruit twice as many warriors.',
      },
      overwhelming: {
        name: 'Overwhelming',
        text: 'Whenever you Recruit, score one point for every two warriors you cannot place because your supply is empty or because there are no legal clearings to place them in. Expand can only trigger once per turn.',
      },
    },
  },
  initial: () => null,
  setup: `${ID}.setup`,
  frames: {
    [`${ID}.setup`]: setup,
    [`${ID}.hospitals`]: {
      enter(c, f) {
        const { seat } = f.data as { seat: Seat };
        c.pop();
        const at = keepOf(c, seat);
        if (!at) return;
        c.emit({ type: 'named', seat, name: 'Hospitals' });
        placePieces(c, seat, 'warrior', at, 2);
      },
    },
  },
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  redact(e) {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary: (g, seat): ClockworkMarquiseSummary => ({
    ...choiceOf(g, seat),
    tracks: Object.fromEntries(
      BUILDINGS.map((name) => [name, { built: builtOf(g, seat, name), points: pointsFor(g, seat, name) }]),
    ) as ClockworkMarquiseSummary['tracks'],
    keep: keepOf(g, seat) ?? null,
  }),
  hooks: {
    forbidsPlacing: (g, { seat }, _who, at) =>
      keepOf(g, seat) === at ? { name: "The Mechanical Marquise's keep", lawRef: 'Rootbotics 4.2.1' } : null,
    hitsPerBuilding: (g, { seat }) => (hasTrait(g, seat, 'fortified') ? 2 : undefined),
    onBattleEnd(g, { seat }, b) {
      const lost = b.sides.defender.taken[`${seat}:warrior:warrior`] ?? 0;
      return b.defender === seat && lost >= 2 && hasTrait(g, seat, 'hospitals') && keepOf(g, seat)
        ? [
            {
              because: seat,
              kind: `${ID}.hospitals`,
              step: 'start',
              data: { seat },
              label: 'Hospitals',
              independent: true,
            },
          ]
        : [];
    },
  },
});
