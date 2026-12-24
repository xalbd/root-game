import type {
  ClearingId,
  FactionModule,
  FrameHandler,
  Game,
  Option,
  Seat,
  Trigger,
} from '../../src/index.ts';
import {
  askForCard,
  battleOptions,
  canPlace,
  clearingsOf,
  cornersOf,
  craftCard,
  craftOptions,
  discard,
  drawAndDiscard,
  inClearing,
  inSupply,
  matchesClearing,
  moveOptions,
  oppositeOf,
  pieceCrafters,
  placePieces,
  placesOf,
  ruledBy,
  score,
  sharedActions,
  subjectCard,
  takeBattle,
  takeMove,
  takeShared,
} from '../../src/kit.ts';

/** Marquise-like: nobody else places at the keep, and removed warriors may come back there. */

const keepOf = (g: Game, seat: Seat): ClearingId | undefined => placesOf(g, seat, 'keep')[0];

const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.ask({
      seat,
      kind: 'cats.keep',
      lawRef: '6.3.2',
      prompt: 'Where does the keep go?',
      options: cornersOf(c).map((at) => ({ id: at, action: 'keep', label: 'Keep', to: inClearing(at) })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    const home = o.id;
    c.emit({ type: 'startingClearing', seat, at: home });
    placePieces(c, seat, 'keep', home);
    placePieces(c, seat, 'workshop', home);
    for (const at of clearingsOf(c)) if (at !== oppositeOf(c, home)) placePieces(c, seat, 'warrior', at);
    c.pop();
  },
};

const buildOptions = (g: Game, seat: Seat): Option[] =>
  inSupply(g, seat, 'workshop') === 0
    ? []
    : ruledBy(g, seat)
        .filter((at) => canPlace(g, seat, 'workshop', at))
        .map((at) => ({ id: `build:${at}`, action: 'build', label: 'Build', to: inClearing(at) }));

const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const left = f.step === 'start' ? 3 : (f.data as number);
    if (f.step === 'start') c.goto('act', left);
    const shared = sharedActions(c, seat);
    const crafts = craftOptions(c, seat);
    c.ask({
      seat,
      kind: 'cats.action',
      lawRef: '6.5',
      prompt: '',
      options: [
        ...(left > 0
          ? [
              ...moveOptions(c, seat),
              ...battleOptions(c, seat),
              ...buildOptions(c, seat),
              { id: 'recruit', action: 'recruit', label: 'Recruit' },
            ]
          : []),
        ...crafts.options,
        ...shared.options,
        { id: 'end', action: 'end', label: 'End' },
      ],
      unavailable: [...crafts.unavailable, ...shared.unavailable],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'craft') return craftCard(c, seat, o);
    if (o.action === 'end') return c.pop();
    c.goto('act', (f.data as number) - 1);
    if (o.action === 'move') takeMove(c, seat, o, param);
    if (o.action === 'battle') takeBattle(c, seat, o);
    if (o.action === 'recruit')
      for (const at of placesOf(c, seat, 'workshop')) placePieces(c, seat, 'warrior', at);
    if (o.to?.at === 'clearing' && o.action === 'build') {
      placePieces(c, seat, 'workshop', o.to.clearing);
      score(c, [{ seat, points: 2, reason: 'building' }]);
    }
  },
};

type Wounded = { seat: Seat; at: ClearingId; count: number };
const hospitals: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as Wounded;
    // The keep may be gone by now, and an earlier effect may have taken the last card.
    const asked =
      keepOf(c, seat) !== undefined &&
      askForCard(c, {
        seat,
        kind: 'cats.hospitals',
        lawRef: '6.2.3',
        prompt: 'Bring them back?',
        action: 'heal',
        verb: 'Spend',
        to: { zone: 'discard' },
        fits: (card) => matchesClearing(c, card, at),
        decline: 'No',
        none: 'No card matches.',
      });
    if (!asked) c.pop();
  },
  answer(c, f, _d, o) {
    const { seat, count } = f.data as Wounded;
    c.pop();
    if (o.action === 'decline') return;
    discard(c, seat, subjectCard(o));
    placePieces(c, seat, 'warrior', keepOf(c, seat) ?? '', count);
  },
};

export const cats: FactionModule = {
  id: 'cats',
  setupOrder: 'A',
  pieces: {
    warrior: { kind: 'warrior', count: 16 },
    workshop: { kind: 'building', count: 6 },
    keep: { kind: 'token', count: 1 },
  },
  initial: () => ({}),
  setup: 'cats.setup',
  phases: { daylight: 'cats.daylight', evening: 'cats.evening' },
  offers: { daylight: 'none' },
  frames: {
    'cats.setup': setup,
    'cats.daylight': daylight,
    'cats.hospitals': hospitals,
    'cats.evening': {
      enter(c) {
        c.pop();
        drawAndDiscard(c, c.s.turn.seat, 1, '6.6');
      },
    },
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'workshop'),
  evolve: (_own, e) => {
    throw new Error(`unknown event ${e.type}`);
  },
  redact: (e) => {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary: () => null,
  hooks: {
    forbidsPlacing: (g, { seat }, _who, at) =>
      keepOf(g, seat) === at ? { name: 'The keep', lawRef: '6.2.2' } : null,
    onRemoved(g, { seat }, { pieces }) {
      // Even with an empty hand, because an effect such as Tax Collector draws before this is resolved.
      if (keepOf(g, seat) === undefined) return [];
      return pieces
        .filter((p) => p.seat === seat && p.kind === 'warrior')
        .map(
          ({ at, count }): Trigger => ({
            because: seat,
            kind: 'cats.hospitals',
            step: 'start',
            data: { seat, at, count },
            label: `Hospitals for ${at}`,
          }),
        );
    },
  },
};
