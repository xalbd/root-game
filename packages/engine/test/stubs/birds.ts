import type { FactionModule, FrameHandler, Seat } from '../../src/index.ts';
import {
  askForCard,
  battleOptions,
  buildingsAt,
  canPlace,
  clearingsOf,
  cornersOf,
  craftCard,
  craftOptions,
  discard,
  drawAndDiscard,
  drawCards,
  endPhase,
  getCard,
  giveCard,
  handOf,
  inClearing,
  moveOptions,
  pieceCrafters,
  placePieces,
  placesOf,
  ruledBy,
  score,
  seatOf,
  subjectCard,
  suitsOf,
  takeBattle,
  takeMove,
} from '../../src/kit.ts';

/** Eyrie-like: wins ties for rule, hits harder, and has an open pile of orders that may fall apart. */

type Own = { collapses: number };
type Events = { type: 'collapsed'; orders: number };
const DECREE = 'decree';
const decree = (seat: Seat) => ({ zone: 'pile', seat, pile: DECREE }) as const;

const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const taken = c.s.seats.map((s) => s.home);
    const at = cornersOf(c).findLast((x) => !taken.includes(x)) ?? '';
    c.emit({ type: 'startingClearing', seat, at });
    placePieces(c, seat, 'roost', at);
    placePieces(c, seat, 'warrior', at, 6);
    c.pop();
  },
};

const birdsong: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    if (handOf(c, seat).length === 0) drawCards(c, seat);
    if (placesOf(c, seat, 'roost').length === 0) {
      const at = clearingsOf(c).find((x) => canPlace(c, seat, 'roost', x));
      if (at !== undefined) placePieces(c, seat, 'roost', at);
      if (at !== undefined) placePieces(c, seat, 'warrior', at, 3);
    }
    const asked = askForCard(c, {
      seat,
      kind: 'birds.order',
      lawRef: '7.4.2',
      prompt: 'Add an order',
      action: 'add',
      verb: 'Add',
      to: decree(seat),
      fits: () => true,
    });
    if (!asked) c.pop();
  },
  answer(c, _f, { seat }, o) {
    giveCard(c, seat, subjectCard(o), decree(seat));
    c.pop();
  },
};

const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      // Always asked with cards in hand, so that skipping it tells nothing.
      if (handOf(c, seat).length === 0) return c.goto('orders', [...(seatOf(c, seat).piles[DECREE] ?? [])]);
      const crafts = craftOptions(c, seat);
      return c.ask({
        seat,
        kind: 'birds.craft',
        lawRef: '7.5.1',
        prompt: '',
        options: [...crafts.options, { id: 'done', action: 'done', label: 'Done' }],
        unavailable: crafts.unavailable,
      });
    }
    const [order] = f.data as string[];
    if (order === undefined) return c.pop();
    const { suit } = getCard(order);
    const fits = (at: string) => suit === 'bird' || suitsOf(c, at).includes(suit);
    const options = [...moveOptions(c, seat, fits), ...battleOptions(c, seat, fits)];
    if (options.length === 0) {
      const orders = seatOf(c, seat).piles[DECREE] ?? [];
      const birds = orders.filter((x) => getCard(x).suit === 'bird').length;
      score(c, [{ seat, points: -birds, reason: 'turmoil' }]);
      c.emit({ type: 'faction', seat, event: { type: 'collapsed', orders: orders.length } satisfies Events });
      for (const card of [...orders]) discard(c, seat, card, decree(seat));
      return endPhase(c);
    }
    c.ask({ seat, kind: 'birds.obey', lawRef: '7.5.2', prompt: '', options, unavailable: [] });
  },
  answer(c, f, { seat }, o, param) {
    if (o.action === 'craft') return craftCard(c, seat, o);
    if (o.action === 'done') return c.goto('orders', [...(seatOf(c, seat).piles[DECREE] ?? [])]);
    c.goto('orders', (f.data as string[]).slice(1));
    if (o.action === 'move') takeMove(c, seat, o, param);
    else takeBattle(c, seat, o);
  },
};

const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      const sites = ruledBy(c, seat).filter(
        (at) => buildingsAt(c, at, seat) === 0 && canPlace(c, seat, 'roost', at),
      );
      c.goto('score');
      if (sites.length === 0) return;
      return c.ask({
        seat,
        kind: 'birds.roost',
        lawRef: '7.5.2.4',
        prompt: '',
        options: sites.map((at) => ({ id: at, action: 'roost', label: 'Roost', to: inClearing(at) })),
        unavailable: [],
      });
    }
    c.pop();
    score(c, [{ seat, points: placesOf(c, seat, 'roost').length, reason: 'roosts' }]);
    drawAndDiscard(c, seat, 1, '7.6.2');
  },
  answer(c, _f, { seat }, o) {
    placePieces(c, seat, 'roost', o.id);
  },
};

export const birds: FactionModule<Own, Events> = {
  id: 'birds',
  setupOrder: 'B',
  pieces: { warrior: { kind: 'warrior', count: 20 }, roost: { kind: 'building', count: 7 } },
  piles: { [DECREE]: 'all' },
  initial: () => ({ collapses: 0 }),
  setup: 'birds.setup',
  phases: { birdsong: 'birds.birdsong', daylight: 'birds.daylight', evening: 'birds.evening' },
  offers: { daylight: 'end' },
  frames: {
    'birds.setup': setup,
    'birds.birdsong': birdsong,
    'birds.daylight': daylight,
    'birds.evening': evening,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'roost'),
  evolve(own, e) {
    switch (e.type) {
      case 'collapsed':
        own.collapses++;
        return;
      default:
        throw new Error('unknown event');
    }
  },
  redact(e) {
    switch (e.type) {
      case 'collapsed':
        return e;
      default:
        throw new Error('this event has no visibility rule');
    }
  },
  summary: (g, seat) => ({ collapses: (seatOf(g, seat).own as Own).collapses }),
  hooks: {
    winsRuleTies: () => true,
    itemPoints: () => 1,
    extraHits: (_g, { seat }, b) => (b.attacker === seat ? { name: 'Beaks', count: 1 } : null),
    removalPoints: (_g, { seat }, { cause, pieces }) =>
      cause === 'battle' && pieces.some((p) => p.by === seat && p.kind !== 'warrior')
        ? { points: 1, reason: 'despotism' }
        : null,
  },
};
