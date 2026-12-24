import type {
  Battle,
  ClearingId,
  Ctx,
  FactionModule,
  FrameHandler,
  Game,
  HeldItem,
  HitTarget,
  Item,
  Location,
  Option,
  Seat,
  Trigger,
} from '../../src/index.ts';
import {
  adjacentForests,
  adjacentTo,
  at,
  battleOptions,
  clearingAt,
  clearingsAround,
  clearingsOf,
  craftCard,
  craftOptions,
  drawAndDiscard,
  endPhase,
  enemiesOf,
  forestsAt,
  giveCard,
  handOf,
  inClearing,
  isPresent,
  joinBattle,
  mapOf,
  matchesClearing,
  moveOptions,
  movePieces,
  pawnAt,
  removePieces,
  score,
  seatOf,
  sharedActions,
  subjectCard,
  suitsOf,
  takeBattle,
  takeMove,
  takeShared,
  warriorsAt,
} from '../../src/kit.ts';

/** Vagabond-like: a pawn that fights and pays with items, allies whose warriors it borrows, and coalitions. */

type Relation = 'neutral' | 'ally' | 'hostile';
type Own = { relations: Record<Seat, Relation> };
type Events = { type: 'relation'; with: Seat; now: Relation };

const own = (g: Game, seat: Seat) => seatOf(g, seat).own as Own;
const relation = (g: Game, seat: Seat, to: Seat): Relation => own(g, seat).relations[to] ?? 'neutral';
const setRelation = (c: Ctx, seat: Seat, to: Seat, now: Relation) =>
  c.emit({ type: 'faction', seat, event: { type: 'relation', with: to, now } satisfies Events });
const ready = (g: Game, seat: Seat, item: Item): HeldItem[] =>
  seatOf(g, seat).items.filter((i) => i.item === item && !i.exhausted && !i.damaged);
const undamaged = (g: Game, seat: Seat, item?: Item) =>
  seatOf(g, seat).items.filter((i) => !i.damaged && (item === undefined || i.item === item));
const exhaust = (c: Ctx, seat: Seat, ids: string[]) =>
  c.emit({ type: 'itemsChanged', seat, ids, exhausted: true });
const clearingOf = (g: Game, seat: Seat): ClearingId | null => {
  const pawn = pawnAt(g, seat);
  return pawn && clearingAt(pawn);
};

const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.ask({
      seat,
      kind: 'rogue.forest',
      lawRef: '9.3.2',
      prompt: '',
      options: mapOf(c).forests.map(({ id }) => ({
        id,
        action: 'start',
        label: 'Start',
        to: { at: 'forest', forest: id },
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    c.emit({ type: 'pawnPlaced', seat, at: { at: 'forest', forest: o.id } });
    c.emit({
      type: 'pileFilled',
      seat,
      pile: 'questDeck',
      cards: c.shuffle(['quest-1', 'quest-2', 'quest-3', 'quest-4']),
    });
    drawQuest(c, seat);
    const ruins = clearingsOf(c).filter((x) => at(c, x).ruin);
    const hidden = c.shuffle(
      (['bag', 'boot', 'hammer', 'sword'] as const).map((item) => ({ id: `ruin-${item}`, item })),
    );
    c.emit({
      type: 'ruinsFilled',
      items: Object.fromEntries(ruins.map((x, i) => [x, hidden.slice(i, i + 1)])),
    });
    for (const [i, item] of (['boot', 'boot', 'sword', 'hammer', 'torch', 'crossbow'] as const).entries()) {
      c.emit({
        type: 'itemMoved',
        item: { id: `start-${i}`, item },
        from: { zone: 'box' },
        to: { zone: 'seat', seat },
      });
    }
  },
};
function drawQuest(c: Ctx, seat: Seat) {
  const card = seatOf(c, seat).piles.questDeck?.at(-1);
  if (!card) return;
  const from = { zone: 'pile', seat, pile: 'questDeck' } as const;
  c.emit({ type: 'cardMoved', card, from, to: { zone: 'pile', seat, pile: 'quests' } });
}

const forest = (id: string): Location => ({ at: 'forest', forest: id });
const slips = (g: Game, seat: Seat): Option[] => {
  const pawn = pawnAt(g, seat);
  if (!pawn) return [];
  const to: Location[] =
    pawn.at === 'forest'
      ? [...clearingsAround(g, pawn.forest).map(inClearing), ...adjacentForests(g, pawn.forest).map(forest)]
      : [...adjacentTo(g, pawn.clearing).map(inClearing), ...forestsAt(g, pawn.clearing).map(forest)];
  return to.map((place) => ({
    id: `slip:${place.at === 'forest' ? place.forest : place.clearing}`,
    action: 'slip',
    label: 'Slip',
    subject: { type: 'pawn', seat },
    from: pawn,
    to: place,
  }));
};

const birdsong: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const tired = seatOf(c, seat).items.filter((i) => i.exhausted);
    if (tired.length > 0) {
      const ids = tired.slice(0, 4).map((i) => i.id);
      c.emit({ type: 'itemsChanged', seat, ids, exhausted: false });
    }
    c.ask({
      seat,
      kind: 'rogue.slip',
      lawRef: '9.4.2',
      prompt: '',
      options: [...slips(c, seat), { id: 'stay', action: 'stay', label: 'Stay' }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    if (o.action === 'slip') pawnMove(c, seat, o, []);
  },
};
function pawnMove(c: Ctx, seat: Seat, o: Option, along: { seat: Seat; count: number }[]) {
  movePieces(c, {
    actor: seat,
    from: o.from as Location,
    to: o.to as Location,
    pieces: [
      { seat, kind: 'pawn', count: 1 },
      ...along.map((a) => ({ seat: a.seat, kind: 'warrior' as const, count: a.count })),
    ],
  });
}

const actions = (g: Game, seat: Seat): Option[] => {
  const here = clearingOf(g, seat);
  // Law 9.5.1: this action takes a boot of its own. A card that lets him move doesn't.
  const boots = ready(g, seat, 'boot').length;
  const moves = moveOptions(g, seat).filter(
    (o) => o.to?.at === 'clearing' && boots > bootsFor(g, seat, o.to.clearing),
  );
  if (here === null) return moves;
  const option = (id: string, target?: Seat): Option => ({
    id: target === undefined ? id : `${id}:${target}`,
    action: id,
    label: id,
    ...(target === undefined ? {} : { target }),
  });
  const { ruin } = at(g, here);
  return [
    ...moves,
    ...(ready(g, seat, 'sword').length > 0 ? battleOptions(g, seat) : []),
    ...(ruin && ready(g, seat, 'torch').length > 0 ? [option('explore')] : []),
    ...(ready(g, seat, 'crossbow').length > 0
      ? enemiesOf(g, seat)
          .filter((x) => warriorsAt(g, here, x) > 0)
          .map((x) => option('strike', x))
      : []),
    ...enemiesOf(g, seat)
      .filter((x) => isPresent(g, here, x))
      .flatMap((x) =>
        handOf(g, seat)
          .filter((card) => matchesClearing(g, card, here))
          .map(
            (card): Option => ({
              ...option('aid', x),
              id: `aid:${x}:${card}`,
              subject: { type: 'card', card },
            }),
          ),
      ),
    ...(ready(g, seat, 'torch').length > 0 ? [option('hideout')] : []),
  ];
};

const daylight: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const crafts = craftOptions(c, seat);
    c.ask({
      seat,
      kind: 'rogue.action',
      lawRef: '9.5',
      prompt: '',
      options: [
        ...actions(c, seat),
        ...crafts.options,
        ...sharedActions(c, seat).options,
        { id: 'end', action: 'end', label: 'End' },
      ],
      unavailable: crafts.unavailable,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    const here = clearingOf(c, seat) ?? '';
    const pay = (item: Item) => exhaust(c, seat, [ready(c, seat, item)[0]?.id ?? '']);
    switch (o.action) {
      case 'move':
        pay('boot');
        return takeMove(c, seat, o, param);
      case 'craft':
        return craftCard(c, seat, o);
      case 'battle':
        pay('sword');
        return takeBattle(c, seat, o);
      case 'strike': {
        pay('crossbow');
        const target = { seat: o.target ?? -1, kind: 'warrior', name: 'warrior', count: 1 } as const;
        return removePieces(c, 'effect', [{ ...target, at: here, by: seat }]);
      }
      case 'explore': {
        pay('torch');
        const from = { zone: 'ruin', clearing: here } as const;
        for (const item of [...(at(c, here).ruin?.items ?? [])]) {
          c.emit({ type: 'itemMoved', item, from, to: { zone: 'seat', seat } });
        }
        c.emit({ type: 'ruinRemoved', at: here });
        return score(c, [{ seat, points: 1, reason: 'exploring' }]);
      }
      case 'aid': {
        const target = o.target ?? -1;
        giveCard(c, seat, subjectCard(o), { zone: 'hand', seat: target });
        const gift = seatOf(c, target).items[0];
        if (gift) {
          const item = { id: gift.id, item: gift.item };
          c.emit({
            type: 'itemMoved',
            item,
            from: { zone: 'seat', seat: target },
            to: { zone: 'seat', seat },
          });
        }
        if (relation(c, seat, target) === 'neutral') setRelation(c, seat, target, 'ally');
        return score(c, [{ seat, points: 1, reason: 'aid' }]);
      }
      case 'hideout':
        pay('torch');
        return endPhase(c);
      default:
        return c.pop();
    }
  },
};

const evening: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const broken = seatOf(c, seat).items.filter((i) => i.damaged);
    if (pawnAt(c, seat)?.at === 'forest' && broken.length > 0) {
      c.emit({
        type: 'itemsChanged',
        seat,
        ids: broken.map((i) => i.id),
        damaged: false,
        exhausted: false,
      });
    }
    c.pop();
    drawAndDiscard(c, seat, 1 + ready(c, seat, 'coins').length, '9.6.2');
  },
};

/** Law 9.2.9.2.2: a move that asks which ally comes along. */
type Travel = { seat: Seat; option: Option };
const travel: FrameHandler = {
  enter(c, f) {
    const { seat, option } = f.data as unknown as Travel;
    const from = clearingAt(option.from as Location) ?? '';
    c.ask({
      seat,
      kind: 'rogue.travel',
      lawRef: '9.2.9.2.2',
      prompt: '',
      options: [
        ...alliesAt(c, seat, from).map((x) => ({
          id: `with:${x}`,
          action: 'with',
          label: 'Together',
          target: x,
          param: { type: 'count' as const, min: 1, max: warriorsAt(c, from, x) },
        })),
        { id: 'alone', action: 'alone', label: 'Alone' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, o, param) {
    const { seat, option } = f.data as unknown as Travel;
    c.pop();
    pawnMove(c, seat, option, o.target === undefined ? [] : [{ seat: o.target, count: Number(param) }]);
  },
};
/** Unlike the Vagabond, he borrows from anyone who isn't hostile, so that random games often get to it. */
const alliesAt = (g: Game, seat: Seat, place: ClearingId): Seat[] =>
  enemiesOf(g, seat).filter((x) => relation(g, seat, x) !== 'hostile' && warriorsAt(g, place, x) > 0);
/** Law 9.2.9.3.2: what any move into a hostile clearing takes. */
const bootsFor = (g: Game, seat: Seat, to: ClearingId): number =>
  enemiesOf(g, seat).some((x) => relation(g, seat, x) === 'hostile' && warriorsAt(g, to, x) > 0) ? 1 : 0;

const helpers = (g: Game, seat: Seat, b: Pick<Battle, 'defender' | 'at'>) =>
  alliesAt(g, seat, b.at).filter((x) => x !== b.defender && relation(g, seat, b.defender) !== 'ally');
const recruit: FrameHandler = {
  enter(c, f) {
    const { seat, allies } = f.data as { seat: Seat; allies: Seat[] };
    c.ask({
      seat,
      kind: 'rogue.ally',
      lawRef: '9.2.9.2.3',
      prompt: '',
      options: [
        ...allies.map((x) => ({ id: `with:${x}`, action: 'with', label: 'Fight with', target: x })),
        { id: 'alone', action: 'alone', label: 'Alone' },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, _d, o) {
    c.pop();
    if (o.target !== undefined) joinBattle(c, o.target);
  },
};

/** Changes of heart and damage that follow from something else, one frame for each. */
const aftermath: FrameHandler = {
  enter(c, f) {
    const { seat, other } = f.data as { seat: Seat; other: Seat };
    if (f.step === 'hostile') {
      c.pop();
      return setRelation(c, seat, other, 'hostile');
    }
    const ids = undamaged(c, seat).map((i) => i.id);
    if (ids.length <= 3) {
      c.pop();
      if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, damaged: true });
      return;
    }
    c.ask({
      seat,
      kind: 'rogue.wreckage',
      lawRef: '9.2.2.1',
      prompt: '',
      options: [
        { id: 'damage', action: 'damage', label: 'Damage', param: { type: 'subset', size: 3, of: ids } },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    c.pop();
    c.emit({ type: 'itemsChanged', seat, ids: param as string[], damaged: true });
  },
};
const becomesHostile = (seat: Seat, other: Seat): Trigger => ({
  because: other,
  kind: 'rogue.aftermath',
  step: 'hostile',
  data: { seat, other },
  label: 'Hostility',
  independent: true,
});

const itemTargets = (g: Game, seat: Seat): HitTarget[] =>
  undamaged(g, seat).map(({ id, item }) => ({ type: 'item', id, item }));

export const rogue: FactionModule<Own, Events> = {
  id: 'rogue',
  setupOrder: 'D',
  pieces: { pawn: { kind: 'pawn', count: 1 } },
  piles: { questDeck: 'none', quests: 'all' },
  initial: () => ({ relations: {} }),
  setup: 'rogue.setup',
  phases: { birdsong: 'rogue.birdsong', daylight: 'rogue.daylight', evening: 'rogue.evening' },
  offers: { daylight: 'none' },
  frames: {
    'rogue.setup': setup,
    'rogue.birdsong': birdsong,
    'rogue.daylight': daylight,
    'rogue.evening': evening,
    'rogue.travel': travel,
    'rogue.recruit': recruit,
    'rogue.aftermath': aftermath,
  },
  crafters(g, seat) {
    const here = clearingOf(g, seat);
    return ready(g, seat, 'hammer').map(({ id }) => ({ id, suits: here ? suitsOf(g, here) : [] }));
  },
  activate: exhaust,
  evolve(state, e) {
    switch (e.type) {
      case 'relation':
        state.relations[e.with] = e.now;
        return;
      default:
        throw new Error('unknown event');
    }
  },
  redact(e) {
    switch (e.type) {
      case 'relation':
        return e;
      default:
        throw new Error('this event has no visibility rule');
    }
  },
  summary: (g, seat) => ({ relations: { ...own(g, seat).relations } }),
  hooks: {
    movesWithoutRule: () => true,
    ownMoves: {
      options(g, { seat }, from) {
        const pawn = pawnAt(g, seat);
        if (!pawn || (from && (pawn.at !== 'clearing' || !from(pawn.clearing)))) return [];
        const to = pawn.at === 'forest' ? clearingsAround(g, pawn.forest) : adjacentTo(g, pawn.clearing);
        return to
          .filter((x) => ready(g, seat, 'boot').length >= bootsFor(g, seat, x))
          .map((x) => ({
            id: `move:${x}`,
            action: 'move',
            label: 'Move',
            subject: { type: 'pawn', seat },
            from: pawn,
            to: inClearing(x),
          }));
      },
      take(c, { seat }, o) {
        const to = clearingAt(o.to as Location) ?? '';
        const boots = ready(c, seat, 'boot').slice(0, bootsFor(c, seat, to));
        if (boots.length > 0) {
          exhaust(
            c,
            seat,
            boots.map((i) => i.id),
          );
        }
        const from = clearingAt(o.from as Location);
        if (from && alliesAt(c, seat, from).length > 0)
          c.push('rogue.travel', 'ask', { seat, option: o } as never);
        else pawnMove(c, seat, o, []);
      },
    },
    formsCoalitions: true,
    onCoalition: (c, { seat }, partner) => setRelation(c, seat, partner, 'neutral'),
    maxRolledHits: (g, { seat }, b) =>
      undamaged(g, seat, 'sword').length + (b.ally === null ? 0 : warriorsAt(g, b.at, b.ally)),
    isDefenseless: (g, { seat }) => undamaged(g, seat, 'sword').length === 0,
    absorbs(g, { seat }, b) {
      const count = b.ally === null ? 0 : warriorsAt(g, b.at, b.ally);
      if (b.ally === null || count === 0) return [itemTargets(g, seat)];
      const borrowed = { type: 'piece', seat: b.ally, kind: 'warrior', name: 'warrior', count } as const;
      return [[...itemTargets(g, seat), borrowed]];
    },
    mayBorrowFrom: (g, { seat }, b) => helpers(g, seat, b),
    onBattleStart(g, { seat }, b) {
      const allies = b.attacker === seat ? helpers(g, seat, b) : [];
      if (allies.length === 0) return [];
      return [
        { because: seat, kind: 'rogue.recruit', step: 'ask', data: { seat, allies }, label: 'Call an ally' },
      ];
    },
    onBattleEnd(_g, { seat }, b) {
      if (b.attacker !== seat || b.ally === null) return [];
      const taken = Object.entries(b.sides.attacker.taken);
      const sum = (item: boolean) =>
        taken.filter(([key]) => key.startsWith('item:') === item).reduce((n, [, x]) => n + x, 0);
      return sum(false) > sum(true) ? [becomesHostile(seat, b.ally)] : [];
    },
    onRemoved(g, { seat }, { pieces, wiped }) {
      const victims = new Set(pieces.filter((p) => p.by === seat && p.kind === 'warrior').map((p) => p.seat));
      const here = clearingOf(g, seat);
      return [
        ...[...victims]
          .filter((x) => x !== seat && relation(g, seat, x) !== 'hostile')
          .map((x) => becomesHostile(seat, x)),
        ...(wiped && here && wiped.clearings.includes(here) && enemiesOf(g, seat).includes(wiped.by)
          ? [
              {
                because: seat,
                kind: 'rogue.aftermath',
                step: 'damage',
                data: { seat, other: wiped.by },
                label: 'Damage three items',
              },
            ]
          : []),
      ];
    },
    removalPoints(g, { seat }, { cause, pieces }) {
      if (cause !== 'battle' || g.s.turn.seat !== seat) return null;
      const points = pieces
        .filter((p) => p.by === seat && relation(g, seat, p.seat) === 'hostile')
        .reduce((n, p) => n + p.count, 0);
      return { points, reason: 'infamy' };
    },
  },
};
