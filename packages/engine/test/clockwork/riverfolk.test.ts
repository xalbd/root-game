import { describe, expect, test } from 'vitest';
import type { CardId, ClearingId, GameState } from '../../src/index.ts';
import { removePieces } from '../../src/rules/pieces.ts';
import { doesRule } from '../../src/rules/queries.ts';
import { runTriggers } from '../../src/rules/triggers.ts';
import { autumnWorld, deal, loadDice, put, Scene } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-riverfolk';
const [FOX, RABBIT, MOUSE, BIRD, TEA] = [
  'tax-collector-fox-1',
  'command-warren-rabbit-1',
  'mouse-in-a-sack-mouse-1',
  'armorers-bird-1',
  'root-tea-rabbit-1',
];
type Robots = Omit<Situation, 'bot' | 'order'> & { market?: CardId[]; payments?: Record<number, number> };
function stockUp(s: GameState, seat: number, market: CardId[], payments: Record<number, number>) {
  const there = s.seats[seat];
  if (!there) return;
  s.deck = s.deck.filter((x) => !market.includes(x));
  there.piles.market = [...market];
  there.boxes = { payments: { ...payments } };
  for (const [owner, count] of Object.entries(payments)) {
    const from = s.seats[Number(owner)];
    if (from) from.supply.warrior = (from.supply.warrior ?? 0) - count;
  }
}
const robots = (
  name: 'birdsong' | 'daylight' | 'evening',
  { market = [], payments = {}, also, ...x }: Robots,
) =>
  phase(name, {
    bot: BOT,
    ...x,
    also(s) {
      stockUp(s, 0, market, payments);
      also?.(s);
    },
  });
const marketIn = (s: Scene) => s.state.seats[0]?.piles.market;
const paidIn = (s: Scene) => s.state.seats[0]?.boxes?.payments;

describe('rootbotics 9: Riverfolk Robots', () => {
  test('9.4: fills the Market on the right, and crafts the first new item', () => {
    const s = robots('birdsong', { market: [TEA, FOX, RABBIT], deck: [MOUSE, BIRD] });
    expect(acts(s)).toEqual(['stock', 'craft']);
    // The tea was there before, so it stays.
    expect(marketIn(s)).toEqual([TEA, FOX, RABBIT, BIRD]);
    expect(s.state.discard).toEqual([MOUSE]);
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('9.5.1, 9.5.2: a post and a warrior where the best customer is, then one in each clearing', () => {
    const s = robots('daylight', {
      market: [BIRD, FOX],
      payments: { 0: 1, 1: 2 },
      pieces: [{}, { warrior: { c8: 1 } }],
    });
    expect(acts(s)).toEqual(['place:post-fox:c8', 'recruit']);
    expect(s.state.board.c8).toMatchObject({ tokens: [{ name: 'post-fox' }], warriors: { 0: 2 } });
    expect(s.state.board.c1?.warriors[0]).toBe(1);
  });
  test('9.5.2: along the river with a bird', () => {
    const s = robots('daylight', { market: [BIRD], payments: { 1: 1 }, choice: { level: 'easy' } });
    acts(s);
    const where = Object.entries(s.state.board).filter(([, x]) => (x.warriors[0] ?? 0) > 0);
    expect(where.map(([at]) => at).toSorted()).toEqual(['c11', 'c2', 'c4', 'c7', 'c9']);
  });
  test('9.2.4: with nothing in Payments they organize and battle everywhere', () => {
    const s = robots('daylight', {
      market: [FOX],
      pieces: [{ warrior: { c5: 2 } }, { warrior: { c5: 1 }, roost: { c2: 1 } }],
      also: (state) => loadDice(state, 0, 0),
    });
    const did = acts(s);
    expect(did.slice(2)).toEqual(['protectionism', 'battle:c5']);
    expect(s.state.seats[0]?.score).toBe(1);
    const quiet = robots('daylight', { market: [FOX], payments: { 1: 1 } });
    expect(acts(quiet)).not.toContain('protectionism');
  });
  test('9.6: scores the most warriors in Payments, and takes in its own', () => {
    const s = robots('evening', {
      market: [FOX, RABBIT, MOUSE],
      payments: { 0: 1, 1: 3 },
      pieces: [{ warrior: { c1: 4, c2: 2 } }],
      also(state) {
        const own = state.seats[0];
        if (own) own.own = { hired: null, shield: true, sword: false };
      },
    });
    expect(acts(s)).toEqual(['collect:c1']);
    expect(s.state.seats[0]?.score).toBe(3);
    expect(s.state.seats[1]?.supply.warrior).toBe(20);
    expect(paidIn(s)).toEqual({ 0: 3 });
    expect(marketIn(s)).toEqual([MOUSE]);
  });

  const shopping = (points: number, traits: string[] = [], buyer = 'eyrie', post?: ClearingId) =>
    new Scene(
      [BOT, buyer],
      (s) => {
        s.turn = { ...s.turn, seat: 1, phase: 'birdsong' };
        s.setup.clockwork = { [BOT]: { level: 'default', traits } };
        stockUp(s, 0, [FOX, TEA], {});
        setScore(s, 1, points);
        if (post) {
          put(s, 0, 'post-fox', post);
          put(s, 1, 'warrior', post, 1);
        }
      },
      (c) =>
        runTriggers(
          c,
          c.rules.factions[BOT]?.hooks?.onTurnStart?.(c, { seat: 0, card: null }, 1) ?? [],
          null,
        ),
      autumnWorld,
    );
  test('9.2.3: a service costs two to four warriors, by the points of the buyer', () => {
    for (const [points, cost] of [
      [9, 2],
      [10, 3],
      [20, 4],
    ] as const) {
      const s = shopping(points, ['greedy']);
      s.answer(`buy-card:${TEA}`);
      expect(paidIn(s)).toEqual({ 1: cost });
      expect(s.state.hands[1]).toEqual([TEA]);
      // One service is all they get.
      expect(s.asked).toEqual(['1 idle']);
      expect(s.state.seats[0]?.score).toBe(1);
    }
  });
  test('9.2.3: one more for a trade post, and the Vagabond pays with warriors of the Riverfolk', () => {
    const s = shopping(0, [], 'eyrie', 'c1');
    s.answer('buy-boats').answer(`buy-card:${FOX}`);
    expect(paidIn(s)).toEqual({ 1: 4 });
    const vagabond = shopping(0, [], 'vagabond');
    expect(vagabond.options()).not.toContain('buy-mercenaries');
    vagabond.answer(`buy-card:${TEA}`);
    expect(paidIn(vagabond)).toEqual({ 0: 2 });
  });
  test('whoever removes a trade post gets half of their warriors back', () => {
    const s = new Scene(
      [BOT, 'eyrie'],
      (state) => {
        put(state, 0, 'post-fox', 'c1');
        stockUp(state, 0, [], { 1: 3 });
      },
      (c) =>
        removePieces(c, 'effect', [{ seat: 0, kind: 'token', name: 'post-fox', count: 1, at: 'c1', by: 1 }]),
      autumnWorld,
    );
    expect(paidIn(s)).toEqual({ 1: 1 });
    // 9.2.2: it comes back to their board.
    expect(s.state.seats[0]?.supply['post-fox']).toBe(3);
  });
  test('Involved: in the turn of whoever did not buy them, the Mercenaries stand with everybody else', () => {
    const rules = (traits: string[]) => {
      let does = false;
      new Scene(
        [BOT, 'marquise', 'eyrie'],
        (s) => {
          s.turn = { ...s.turn, seat: 1, phase: 'daylight' };
          s.setup.clockwork = { [BOT]: { level: 'default', traits } };
          put(s, 0, 'warrior', 'c1', 3);
          put(s, 1, 'warrior', 'c1', 3);
          put(s, 2, 'warrior', 'c1', 1);
        },
        (c) => {
          does = doesRule(c, 2, 'c1');
        },
        autumnWorld,
      );
      return does;
    };
    expect(rules([])).toBe(false);
    expect(rules(['involved'])).toBe(true);
  });
});

describe('rootbotics 9.7: bots buy services', () => {
  test('an item instead of an order card without one, the one with the most points', () => {
    const s = phase('birdsong', {
      bot: 'clockwork-marquise',
      others: [BOT],
      deck: [FOX],
      also: (state) => stockUp(state, 1, [MOUSE, TEA, 'anvil-fox-1'], {}),
    });
    const did = acts(s);
    expect(did[0]).toBe('reveal');
    expect(did[1]).toMatch(/^buy:/);
    expect(did[2]).toBe('craft');
    expect(s.state.seats[1]?.boxes?.payments).toEqual({ 0: 2 });
    expect(s.state.discard).toEqual([FOX]);
  });
  test('not with fewer points than the Riverfolk, and people sell from their hand', () => {
    const buys = (points: number) =>
      acts(
        phase('birdsong', {
          bot: 'clockwork-marquise',
          others: ['riverfolk'],
          deck: [FOX],
          also(state) {
            setScore(state, 1, points);
            deal(state, 1, TEA);
          },
        }),
      );
    expect(buys(1)).toEqual(['reveal']);
    expect(buys(0)).toEqual(['reveal', `buy:${TEA}`, 'craft']);
  });
  test('Mercenaries for a battle with two warriors, and to rule where a building could go', () => {
    type Army = Record<ClearingId, number>;
    const daylight = (own: Army, river: Army, enemies: Army) => {
      const s = phase('daylight', {
        bot: 'clockwork-marquise',
        others: [BOT, 'eyrie'],
        pieces: [{ warrior: own }, { warrior: river }, { warrior: enemies }],
        order: FOX,
        also: (state) => loadDice(state, 0, 0),
      });
      acts(s);
      return s.state.seats[1]?.boxes?.payments;
    };
    expect(daylight({ c1: 2 }, { c1: 1 }, { c1: 1 })).toEqual({ 0: 2 });
    expect(daylight({ c1: 3 }, { c1: 1 }, {})).toEqual({});
    expect(daylight({ c8: 3 }, { c8: 2 }, { c8: 4 })).toEqual({ 0: 2 });
    expect(daylight({ c8: 3 }, { c8: 1 }, { c8: 9 })).toEqual({});
  });
});
