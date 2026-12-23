import type {
  CardId,
  ClearingId,
  Ctx,
  FactionModule,
  FrameHandler,
  Game,
  Option,
  Seat,
  Trigger,
  Zone,
} from '../../src/index.ts';
import {
  adjacentTo,
  askForCard,
  battleOptions,
  canPlace,
  clearingsOf,
  craftCard,
  craftOptions,
  discard,
  drawAndDiscard,
  drawInto,
  getCard,
  giveCard,
  handOf,
  inClearing,
  inSupply,
  matchesClearing,
  moveOptions,
  openSlots,
  pieceCrafters,
  placePieces,
  placesOf,
  removeAllEnemies,
  score,
  seatOf,
  sharedActions,
  showHand,
  subjectCard,
  suitsOf,
  takeBattle,
  takeMove,
  takeShared,
  tokensAt,
} from '../../src/kit.ts';

/** Alliance-like: a pile only its owner sees, cards that others must give up, and warriors on the board. */

type Own = { omen: string | null };
type Events = { type: 'omenSeen'; card: CardId | null };
const PILE = 'supporters';
const pileOf = (seat: Seat): Zone => ({ zone: 'pile', seat, pile: PILE });
const supporters = (g: Game, seat: Seat): CardId[] => seatOf(g, seat).piles[PILE] ?? [];
const matching = (g: Game, seat: Seat, at: ClearingId) =>
  supporters(g, seat).filter((card) => matchesClearing(g, card, at));
const bases = (g: Game, seat: Seat) => placesOf(g, seat, 'base');
/** Law 8.2.3.1, with a limit in any case, so that random players can't hoard the whole deck and stop the game. */
const room = (g: Game, seat: Seat): Zone =>
  supporters(g, seat).length < (bases(g, seat).length > 0 ? 8 : 5) ? pileOf(seat) : { zone: 'discard' };

const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    for (let i = 0; i < 3; i++) drawInto(c, pileOf(seat));
    const card = supporters(c, seat)[0] ?? null;
    c.emit({ type: 'faction', seat, event: { type: 'omenSeen', card } satisfies Events });
    c.pop();
  },
};

const spreads = (g: Game, seat: Seat): Option[] => {
  const held = clearingsOf(g).filter((at) => tokensAt(g, at, seat) > 0);
  if (inSupply(g, seat, 'sympathy') === 0) return [];
  return clearingsOf(g)
    .filter(
      (at) => !held.includes(at) && (held.length === 0 || adjacentTo(g, at).some((x) => held.includes(x))),
    )
    .filter((at) => matching(g, seat, at).length > 0 && canPlace(g, seat, 'sympathy', at))
    .map((at) => ({ id: `spread:${at}`, action: 'spread', label: 'Spread', to: inClearing(at) }));
};
const revolts = (g: Game, seat: Seat): Option[] =>
  clearingsOf(g)
    .filter((at) => tokensAt(g, at, seat) > 0 && matching(g, seat, at).length >= 2)
    .filter(() => inSupply(g, seat, 'base') > 0)
    .map((at) => ({ id: `revolt:${at}`, action: 'revolt', label: 'Revolt', to: inClearing(at) }));

const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'rise') {
      // A step of its own, because what the removal sets off comes first.
      const at = f.data as ClearingId;
      if (openSlots(c, at) > 0) placePieces(c, seat, 'base', at);
      placePieces(c, seat, 'warrior', at, 2);
      if (inSupply(c, seat, 'warrior') > 0) c.emit({ type: 'warriorsBoxed', seat, count: 1 });
      return c.goto('start');
    }
    c.ask({
      seat,
      kind: 'mice.birdsong',
      lawRef: '8.4',
      prompt: '',
      options: [
        ...revolts(c, seat),
        ...spreads(c, seat),
        ...sharedActions(c, seat).options,
        { id: 'done', action: 'done', label: 'Done' },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.to?.at !== 'clearing') return c.pop();
    const at = o.to.clearing;
    for (const card of matching(c, seat, at).slice(0, o.action === 'revolt' ? 2 : 1)) {
      discard(c, seat, card, pileOf(seat));
    }
    if (o.action === 'spread') {
      placePieces(c, seat, 'sympathy', at);
      return score(c, [{ seat, points: 1, reason: 'sympathy' }]);
    }
    c.goto('rise', at);
    removeAllEnemies(c, seat, [at]);
  },
};

const daylight: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const crafts = craftOptions(c, seat);
    c.ask({
      seat,
      kind: 'mice.daylight',
      lawRef: '8.5',
      prompt: '',
      options: [
        ...crafts.options,
        ...sharedActions(c, seat).options,
        ...handOf(c, seat).map(
          (card): Option => ({
            id: `mobilize:${card}`,
            action: 'mobilize',
            label: 'Mobilize',
            subject: { type: 'card', card },
          }),
        ),
        { id: 'done', action: 'done', label: 'Done' },
      ],
      unavailable: crafts.unavailable,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'craft') return craftCard(c, seat, o);
    if (o.action === 'done') return c.pop();
    giveCard(c, seat, subjectCard(o), room(c, seat));
  },
};

const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const left = f.step === 'start' ? seatOf(c, seat).boxed : (f.data as number);
    if (left === 0) {
      c.pop();
      return drawAndDiscard(c, seat, 1, '8.6.2');
    }
    c.goto('act', left);
    c.ask({
      seat,
      kind: 'mice.operations',
      lawRef: '8.6.1',
      prompt: '',
      options: [
        ...moveOptions(c, seat),
        ...battleOptions(c, seat),
        { id: 'pass', action: 'pass', label: 'Pass' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    c.goto('act', o.action === 'pass' ? 0 : (f.data as number) - 1);
    if (o.action === 'move') takeMove(c, seat, o, param);
    if (o.action === 'battle') takeBattle(c, seat, o);
  },
};

type Outrage = { seat: Seat; payer: Seat; at: ClearingId };
const outrage: FrameHandler = {
  enter(c, f) {
    const { seat, payer, at } = f.data as Outrage;
    const fits = (card: CardId) => matchesClearing(c, card, at);
    if (!handOf(c, payer).some(fits)) {
      showHand(c, payer, seat);
      drawInto(c, room(c, seat));
      return c.pop();
    }
    askForCard(c, {
      seat: payer,
      kind: 'mice.outrage',
      lawRef: '8.2.6',
      prompt: 'Give a card',
      action: 'give',
      verb: 'Give',
      to: room(c, seat),
      fits,
    });
  },
  answer(c, f, _d, o) {
    const { seat, payer } = f.data as Outrage;
    giveCard(c, payer, subjectCard(o), room(c, seat));
    c.pop();
  },
};
const outrageAt = (seat: Seat, payer: Seat, at: ClearingId, because: Seat): Trigger => ({
  because,
  kind: 'mice.outrage',
  step: 'start',
  data: { seat, payer, at },
  label: `Outrage in ${at}`,
});

/** Law 8.2.4, without the officers' share of the paperwork. */
const fallen: FrameHandler = {
  enter(c: Ctx, f) {
    const { seat, at } = f.data as { seat: Seat; at: ClearingId };
    for (const card of matching(c, seat, at)) discard(c, seat, card, pileOf(seat));
    const officers = Math.ceil(seatOf(c, seat).boxed / 2);
    if (officers > 0) c.emit({ type: 'warriorsBoxed', seat, count: -officers });
    c.pop();
  },
};

export const mice: FactionModule<Own, Events> = {
  id: 'mice',
  setupOrder: 'C',
  pieces: {
    warrior: { kind: 'warrior', count: 10 },
    sympathy: { kind: 'token', count: 10 },
    base: { kind: 'building', count: 3 },
  },
  piles: { [PILE]: 'owner' },
  initial: () => ({ omen: null }),
  setup: 'mice.setup',
  phases: { birdsong: 'mice.birdsong', daylight: 'mice.daylight', evening: 'mice.evening' },
  offers: { birdsong: 'none', daylight: 'none' },
  frames: {
    'mice.setup': setup,
    'mice.birdsong': birdsong,
    'mice.daylight': daylight,
    'mice.evening': evening,
    'mice.outrage': outrage,
    'mice.fallen': fallen,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'sympathy'),
  evolve(own, e) {
    switch (e.type) {
      case 'omenSeen':
        own.omen = e.card && getCard(e.card).suit;
        return;
      default:
        throw new Error('unknown event');
    }
  },
  redact(e, isOwner) {
    switch (e.type) {
      case 'omenSeen':
        return { type: e.type, card: isOwner ? e.card : null };
      default:
        throw new Error('this event has no visibility rule');
    }
  },
  summary: (g, seat) => ({ suits: bases(g, seat).flatMap((at) => suitsOf(g, at)) }),
  secrets: (g, seat) => ({ omen: (seatOf(g, seat).own as Own).omen }),
  hooks: {
    takesHighRoll: () => 'Mice first',
    onRemoved(_g, { seat }, { pieces }) {
      return pieces
        .filter((p) => p.seat === seat)
        .flatMap(({ name, at, by }): Trigger[] => {
          if (name === 'sympathy' && by !== seat) return [outrageAt(seat, by, at, seat)];
          if (name !== 'base') return [];
          return [
            { because: seat, kind: 'mice.fallen', step: 'start', data: { seat, at }, label: `Base ${at}` },
          ];
        });
    },
    onMoved(g, { seat }, { to, pieces }) {
      if (to.at !== 'clearing' || tokensAt(g, to.clearing, seat, 'sympathy') === 0) return [];
      // Whoever's warriors moved pays, even if somebody else forced them (FAQ on 8.2.6).
      return pieces
        .filter((p) => p.kind === 'warrior' && p.seat !== seat)
        .map((p) => outrageAt(seat, p.seat, to.clearing, p.seat));
    },
  },
};
