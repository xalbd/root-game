import { getCard } from '../../content/index.ts';
import type { Act, BotChoice, Progress, Script, Step } from '../../core/automaton.ts';
import type { Ctx, FactionModule, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Suit, Zone } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { placePieces, removePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  enemyPlayersOf,
  inSupply,
  isEnemy,
  piecesAt,
  removableAt,
  ruledBy,
  rulerOf,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { roostsOf } from '../eyrie/board.ts';
import { eyrie } from '../eyrie/index.ts';
import { afterDone, battleIn, endOf, firstAct, moveAct, placeAct, scores, waysFrom } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, ORDER, orderOf } from './order.ts';
import { SCRIPT } from './script.ts';
import { orHire } from './services.ts';
import { atRandom, botCorners } from './setup.ts';
import { craftStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, countAt, enemiesAt, isOrdered, mostFirst, pointsOf } from './targets.ts';

const ID = 'clockwork-eyrie';
/** Printed on the Roosts track: with one roost on the map, with two, and so on. */
const POINTS = [0, 1, 2, 3, 4, 5, 6];

type Column = Suit | 'bird';
/** The columns of the Decree, from left to right. Each is also the name of the pile with its cards. */
export const COLUMNS: Column[] = ['fox', 'mouse', 'rabbit', 'bird'];
/** Loyal Viziers, which all lie in the bird column and aren't part of the deck. */
type Own = { viziers: number };
type OwnEvent = { type: 'viziersTucked'; count: number };

const ownOf = (g: Game, seat: Seat) => seatOf(g, seat).own as Own;
const zoneOf = (seat: Seat, column: Column): Zone => ({ zone: 'pile', seat, pile: column });
const cardsIn = (g: Game, seat: Seat, column: Column): CardId[] => seatOf(g, seat).piles[column] ?? [];
const sizeOf = (g: Game, seat: Seat, column: Column): number =>
  cardsIn(g, seat, column).length + (column === 'bird' ? ownOf(g, seat).viziers : 0);
const matching = (g: Game, column: Column): ClearingId[] =>
  clearingsOf(g).filter((at) => column === 'bird' || suitsOf(g, at).includes(column));
const roostAt = (g: Game, seat: Seat, at: ClearingId): number => (roostsOf(g, seat).includes(at) ? 1 : 0);

/** 5.4.3 */
const addToDecree: Step = {
  law: '5.4.3',
  name: 'Add it to the Decree',
  does(c, { seat }) {
    const card = orderOf(c, seat);
    if (card === null) return;
    const from: Zone = { zone: 'pile', seat, pile: ORDER };
    c.emit({ type: 'cardMoved', card, from, to: zoneOf(seat, boardSuit(card)) });
  },
};
/** 5.4.4, while the order card still lies by itself. Which of the two comes first makes no difference. */
const newRoost: Step = {
  law: '5.4.4',
  name: 'A new roost',
  acts(g, { seat, done }) {
    if (done.length > 0 || roostsOf(g, seat).length > 0) return [];
    if (inSupply(g, seat, 'warrior') < 4) return [];
    const open = clearingsOf(g).filter((at) => isOrdered(g, seat, at) && canPlace(g, seat, 'roost', at));
    return firstAct(byPriority(g, open), (at) =>
      placeAct(g, seat, 'roost', at, 1, (c) => {
        if (placePieces(c, seat, 'roost', at) > 0) placePieces(c, seat, 'warrior', at, 4);
      }),
    );
  },
};

/** One act for each column with cards, from left to right (5.5.1). */
const inColumns = (
  law: string,
  name: string,
  act: (g: Game, p: Progress, column: Column, size: number) => Act | null | undefined,
): Step => ({
  law,
  name,
  acts: (g, p) =>
    p.memo.turmoil
      ? []
      : firstAct(afterDone(COLUMNS, p), (column) => {
          const size = sizeOf(g, p.seat, column);
          const found = size > 0 ? act(g, p, column, size) : null;
          return found && { ...found, id: `${found.action}:${column}`, note: `for the ${column} column` };
        }),
});

const recruit = inColumns('5.5.1.I', 'Recruit', (g, { seat, memo }, column, size) => {
  const places = matching(g, column).filter((at) => roostAt(g, seat, at) && canPlace(g, seat, 'warrior', at));
  const [at] = mostFirst(
    byPriority(g, places, 'lowest'),
    (x) => enemiesAt(g, x, seat),
    (x) => -warriorsAt(g, x, seat),
  );
  const count = Math.min(size, inSupply(g, seat, 'warrior'));
  if (at && count > 0) return placeAct(g, seat, 'warrior', at, count);
  if (!hasTrait(g, seat, 'nobility')) return null;
  return {
    id: 'turmoil',
    action: 'turmoil',
    label: 'Fall into turmoil',
    run: () => {
      memo.turmoil = true;
    },
  };
});

/** How many can leave so that the Eyrie still rule, and a warrior for every card stays. */
function free(g: Game, seat: Seat, from: ClearingId, size: number): number {
  let count = warriorsAt(g, from, seat) - size;
  while (count > 0 && rulerOf(g, from, { seat, count: -count }) !== seat) count--;
  return count;
}
const move = inColumns('5.5.1.II', 'Move', (g, { seat }, column, size) => {
  const ruled = byPriority(
    g,
    ruledBy(g, seat).filter((at) => matching(g, column).includes(at)),
  );
  const origins = mostFirst(ruled, (at) => warriorsAt(g, at, seat));
  const last = byPriority(g, clearingsOf(g), 'lowest');
  return firstAct(origins, (from) => {
    const count = free(g, seat, from, size);
    if (count <= 0) return null;
    const [way] = mostFirst(
      waysFrom(g, seat, from),
      (x) => -roostAt(g, seat, endOf(x)),
      (x) => -enemiesAt(g, endOf(x), seat),
      (x) => -last.indexOf(endOf(x)),
    );
    return way && moveAct(seat, from, way, count);
  })[0];
});

const defenseless = (g: Game, seat: Seat, at: ClearingId): number =>
  enemyPlayersOf(g, seat)
    .filter((x) => warriorsAt(g, at, x) === 0)
    .reduce((n, x) => n + countAt(g, at, x, ['building']), 0);
const battle = inColumns('5.5.1.III', 'Battle', (g, { seat, memo }, column) => {
  const places = mostFirst(
    byPriority(g, matching(g, column), 'lowest'),
    (at) => -roostAt(g, seat, at),
    (at) => defenseless(g, seat, at),
  );
  const [act] = firstAct(places, (at) =>
    battleIn(g, seat, at, (players) =>
      mostFirst(
        players,
        (x) => countAt(g, at, x, ['building']),
        (x) => countAt(g, at, x),
        (x) => pointsOf(g, x),
      ),
    ),
  );
  return (
    act && {
      ...act,
      run(c) {
        memo.column = column;
        act.run(c);
      },
    }
  );
});
/** The column that the battle in progress is for, if it has more cards than each other one. */
function isMain(g: Game, seat: Seat): boolean {
  const f = g.s.stack.findLast((x) => x.kind === SCRIPT);
  const column = (f?.data as Progress | undefined)?.memo.column as Column | undefined;
  if (!column) return false;
  const size = sizeOf(g, seat, column);
  return COLUMNS.every(
    (x) =>
      x === column || (hasTrait(g, seat, 'focused') ? sizeOf(g, seat, x) <= size : sizeOf(g, seat, x) < size),
  );
}

/** Buildings and tokens of players without warriors there, where the Eyrie have some. */
const relentless: Step = {
  law: '3.3.2',
  name: 'Relentless',
  acts(g, { seat, done, memo }) {
    if (done.length > 0 || memo.turmoil || !hasTrait(g, seat, 'relentless')) return [];
    const lost = clearingsOf(g)
      .filter((at) => warriorsAt(g, at, seat) > 0)
      .flatMap((at) =>
        enemyPlayersOf(g, seat)
          .filter((x) => warriorsAt(g, at, x) === 0)
          .flatMap((x) => removableAt(g, at, x).map((piece) => ({ ...piece, at, by: seat }))),
      );
    if (lost.length === 0) return [];
    return [
      {
        id: 'relentless',
        action: 'remove',
        label: 'Remove defenseless buildings and tokens',
        run: (c) => removePieces(c, 'effect', lost),
      },
    ];
  },
};

/** 5.5.2 */
const build: Step = {
  law: '5.5.2',
  name: 'Build',
  acts(g, { seat, done, memo }) {
    if (done.length > 0 || memo.turmoil) return [];
    const acts = orHire(g, seat, (now) => {
      if (inSupply(now, seat, 'roost') === 0) return [];
      const places = ruledBy(now, seat).filter(
        (at) => !roostAt(now, seat, at) && canPlace(now, seat, 'roost', at),
      );
      return firstAct(byPriority(now, places), (at) => placeAct(g, seat, 'roost', at, 1));
    });
    if (acts.length > 0) return acts;
    return [
      {
        id: 'turmoil',
        action: 'turmoil',
        label: 'Fall into turmoil',
        run: () => {
          memo.turmoil = true;
        },
      },
    ];
  },
};
const swoop: Step = {
  law: '3.3.2',
  name: 'Swoop',
  acts(g, { seat, done, memo }) {
    if (done.length > 0 || memo.turmoil || !hasTrait(g, seat, 'swoop')) return [];
    const open = clearingsOf(g).filter(
      (at) => piecesAt(g, at, seat).length === 0 && canPlace(g, seat, 'warrior', at),
    );
    if (inSupply(g, seat, 'warrior') === 0) return [];
    return firstAct(byPriority(g, open), (at) => placeAct(g, seat, 'warrior', at, 2));
  },
};
/** 5.7 */
const turmoil: Step = {
  law: '5.7',
  name: 'Turmoil',
  does(c, { seat, memo }) {
    if (!memo.turmoil) return;
    c.emit({ type: 'named', seat, name: 'Turmoil' });
    const birds = sizeOf(c, seat, 'bird');
    const cards = COLUMNS.flatMap((column) => cardsIn(c, seat, column).map((card) => ({ card, column })));
    for (const { card, column } of cards) discard(c, seat, card, zoneOf(seat, column));
    const isNoble = hasTrait(c, seat, 'nobility');
    score(c, [{ seat, points: isNoble ? birds : -birds, reason: 'turmoil' }]);
  },
};

const eveningPoints = (g: Game, seat: Seat): number => POINTS[roostsOf(g, seat).length - 1] ?? 0;
const script: Script = {
  birdsong: [revealStep('5.4.1'), craftStep('5.4.2'), newRoost, addToDecree],
  daylight: [recruit, move, battle, relentless, build, swoop, turmoil],
  evening: [scores('5.6', 'Score', eveningPoints, 'their roosts'), nightmareStep],
};

/** 5.3 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const home = atRandom(c, botCorners(c, seat));
    if (!home) throw new Error('no corner is left');
    tuckViziers(c, seat);
    c.emit({ type: 'startingClearing', seat, at: home });
    placePieces(c, seat, 'roost', home);
    placePieces(c, seat, 'warrior', home, 6);
  },
};
/** 5.3.3, and the cards for the difficulty. */
function tuckViziers(c: Ctx, seat: Seat) {
  const count = levelOf(c, seat) === 'easy' ? 1 : 2;
  c.emit({ type: 'faction', seat, event: { type: 'viziersTucked', count } satisfies OwnEvent });
  if (!isHard(c, seat)) return;
  // Somebody may hold them all by now.
  const card = c.s.deck.findLast((x) => getCard(x).kind === 'ambush' && getCard(x).suit === 'bird');
  if (!card) return;
  c.emit({ type: 'cardMoved', card, from: { zone: 'deck' }, to: zoneOf(seat, 'bird') });
}

export type ClockworkEyrieSummary = BotChoice & {
  /** How many cards each column has, with the Loyal Viziers. */
  decree: Record<Column, number>;
  viziers: number;
  roosts: number;
  /** What the roosts score each Evening. */
  points: number;
};

const { warrior, roost } = eyrie.pieces;
if (!warrior || !roost) throw new Error('the Eyrie have other pieces');
const TAX = `${ID}.tax`;
type Tax = { owners: { seat: Seat; count: number }[] };

/** Law of Rootbotics 5: Electric Eyrie. */
export const clockworkEyrie: FactionModule<Own, OwnEvent> = automaton<Own, OwnEvent>({
  id: ID,
  setupOrder: 'B',
  startsInCorner: true,
  pieces: { warrior, roost },
  piles: Object.fromEntries(COLUMNS.map((column) => [column, 'all' as const])),
  automaton: {
    standsFor: 'eyrie',
    script,
    levels: {
      easy: 'During setup, place only one Loyal Vizier in the bird column.',
      challenging: 'During setup, take out one bird ambush from the deck and place it in the bird column.',
      nightmare:
        'During setup, take out one bird ambush from the deck and place it in the bird column. At the end of evening, score one victory point.',
    },
    traits: {
      focused: {
        name: 'Focused',
        text: 'In battle, deal the extra hit even if the Battle column is tied for most cards.',
      },
      nobility: {
        name: 'Nobility',
        text: 'Turmoil is now triggered if you are unable to place a roost or if you are unable to place a warrior. When turmoil occurs, no victory points are lost and instead a point is scored for every bird card in your Decree.',
      },
      relentless: {
        name: 'Relentless',
        text: 'After resolving the Decree, remove all defenseless buildings and tokens in any clearing where you have warriors.',
      },
      swoop: {
        name: 'Swoop',
        text: 'At the end of Daylight, recruit two warriors in the highest priority clearing in which you have no pieces.',
      },
      'war-tax': {
        name: 'War Tax',
        text: 'Whenever you destroy a token or building, the owner of the token loses one victory point.',
      },
    },
  },
  initial: () => ({ viziers: 0 }),
  setup: `${ID}.setup`,
  frames: {
    [`${ID}.setup`]: setup,
    [TAX]: {
      enter(c, f) {
        c.pop();
        const { owners } = f.data as Tax;
        score(
          c,
          owners.map(({ seat, count }) => ({ seat, points: -count, reason: 'War Tax' })),
        );
      },
    },
  },
  evolve(own, e) {
    own.viziers = e.count;
  },
  summary: (g, seat): ClockworkEyrieSummary => ({
    ...choiceOf(g, seat),
    decree: Object.fromEntries(
      COLUMNS.map((column) => [column, sizeOf(g, seat, column)]),
    ) as ClockworkEyrieSummary['decree'],
    viziers: ownOf(g, seat).viziers,
    roosts: roostsOf(g, seat).length,
    points: eveningPoints(g, seat),
  }),
  hooks: {
    winsRuleTies: (g, { seat }, at) => piecesAt(g, at, seat).length > 0, // 5.2.1
    extraHits: (g, { seat }, b) =>
      b.attacker === seat && isMain(g, seat)
        ? { name: 'the longest column of their Decree', count: 1 }
        : null,
    onRemoved(g, { seat }, { pieces }) {
      if (!hasTrait(g, seat, 'war-tax')) return [];
      const taken = pieces.filter((p) => p.by === seat && p.kind !== 'warrior' && isEnemy(g, seat, p.seat));
      const owners = [...Map.groupBy(taken, (p) => p.seat)].map(([owner, list]) => ({
        seat: owner,
        count: list.reduce((n, p) => n + p.count, 0),
      }));
      return owners.length === 0
        ? []
        : [
            {
              because: seat,
              kind: TAX,
              step: 'start',
              data: { owners } satisfies Tax,
              label: 'War Tax',
              independent: true,
            },
          ];
    },
  },
});
