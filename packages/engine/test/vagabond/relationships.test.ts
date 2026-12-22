import { describe, expect, test } from 'vitest';
import type { Relationship, Seat } from '../../src/index.ts';
import {
  moveOptions,
  removeAllEnemies,
  removePieces,
  score,
  startBattle,
  takeMove,
  tokensAt,
  warriorsAt,
} from '../../src/kit.ts';
import { deal, loadDice, put, type Scene } from '../scene.ts';
import {
  daylight,
  during,
  from,
  itemsOf,
  offered,
  paramOf,
  type Start,
  scoreOf,
  statusOf,
  summaryOf,
  visiting,
} from './table.ts';

/** In a fox clearing with two others, and cards and items for many Aids. */
const generous = (relations: Record<Seat, Relationship> = {}, more: Partial<Start> = {}) =>
  daylight({
    at: 'a1',
    items: Array.from({ length: 8 }, (_, i) => `boot${i}`),
    hand: ['make-sword-1', 'make-boot-2', 'make-tea-3', 'make-hammer-1', 'robbery-1', 'tax-1', 'armorers-1'],
    relations,
    others: ['marquise', 'mice'],
    ...more,
    also(x) {
      put(x, 1, 'warrior', 'a1');
      put(x, 2, 'warrior', 'a1');
      more.also?.(x);
    },
  });
const aid = (s: Scene, to: Seat, times = 1) => {
  for (let i = 0; i < times; i++) s.answer(offered(s, 'aid').find((o) => o.startsWith(`aid:${to}:`)) ?? '');
  return s;
};
const relation = (s: Scene, to = 1) => summaryOf(s).relationships[to];

describe('law 9.2.9.1: improving relationships', () => {
  test('one, then two, then three Aids, for 1, 2 and 2 points', () => {
    const s = aid(generous(), 1);
    expect([relation(s), scoreOf(s)]).toEqual([{ status: 'friendly1', aided: 0, needed: 2 }, 1]);
    aid(s, 1);
    expect([relation(s), scoreOf(s)]).toEqual([{ status: 'friendly1', aided: 1, needed: 2 }, 1]);
    aid(s, 1);
    expect([relation(s), scoreOf(s)]).toEqual([{ status: 'friendly2', aided: 0, needed: 3 }, 3]);
    aid(s, 1, 2);
    expect([relation(s), scoreOf(s)]).toEqual([{ status: 'friendly2', aided: 2, needed: 3 }, 3]);
    aid(s, 1);
    // The Aid that makes them Allied doesn't score as aid to an ally too.
    expect([relation(s), scoreOf(s)]).toEqual([{ status: 'allied', aided: 0, needed: null }, 5]);
  });
  test('law 9.2.9.1.1: each faction counts for itself, and in any order', () => {
    const s = generous({ 1: 'friendly1', 2: 'friendly1' });
    aid(s, 1);
    aid(s, 2);
    expect([statusOf(s, 1), statusOf(s, 2)]).toEqual(['friendly1', 'friendly1']);
    aid(s, 1);
    expect([statusOf(s, 1), statusOf(s, 2)]).toEqual(['friendly2', 'friendly1']);
  });
  test('law 9.2.9.1.1: Aids of an earlier turn are forgotten', () => {
    const s = aid(generous({ 1: 'friendly1' }), 1).answer('end');
    expect(relation(s)).toEqual({ status: 'friendly1', aided: 0, needed: 2 });
  });
  test('law 9.2.9.2.1: each Aid to an ally scores two', () => {
    const s = aid(generous({ 1: 'allied' }), 1, 2);
    expect([scoreOf(s), relation(s)]).toEqual([4, { status: 'allied', aided: 0, needed: null }]);
  });
  test('law 9.2.9.3.3: a hostile faction can be aided for its items, but stays hostile', () => {
    const s = generous(
      { 1: 'hostile' },
      { also: (x) => x.seats[1]?.items.push({ id: 'tea', item: 'tea', exhausted: false, damaged: false }) },
    );
    aid(s, 1).answer('take:tea');
    for (const [i, card] of ['make-boot-2', 'make-tea-3', 'armorers-1'].entries()) {
      s.answer(`aid:1:${card}`, [`boot${i + 1}`]);
    }
    expect([itemsOf(s).includes('tea'), scoreOf(s)]).toEqual([true, 0]);
    expect(relation(s)).toEqual({ status: 'hostile', aided: 0, needed: null });
  });
  test('law 9.5.4: a partner in a coalition can be aided, without points', () => {
    const s = generous(
      {},
      {
        also(x) {
          const [me] = x.seats;
          if (me) me.victory = { type: 'coalition', card: 'dominance-fox', with: 1 };
        },
      },
    );
    expect([statusOf(aid(s, 1)), scoreOf(s)]).toEqual(['friendly1', 0]);
  });
  test('law 3.1: winning with an Aid ends the game', () => {
    const s = generous({ 1: 'allied' }, { also: (x) => Object.assign(x.seats[0] ?? {}, { score: 28 }) });
    expect(aid(s, 1).state.winners).toEqual([0]);
  });
});

describe('law 9.2.9.2.2: moving with an ally', () => {
  const start = (relations: Record<Seat, Relationship>, more: Partial<Start> = {}): Start => ({
    at: 'a1',
    items: ['boot'],
    relations,
    others: ['marquise', 'birds'],
    ...more,
    also(x) {
      put(x, 1, 'warrior', 'a1', 3);
      put(x, 2, 'warrior', 'b1', 4);
      more.also?.(x);
    },
  });
  const allied = { 1: 'allied' } as const;
  test('any number of warriors of an Allied faction, or none', () => {
    const s = daylight(start(allied));
    expect(offered(s, 'move').filter((o) => o.startsWith('move:a2'))).toEqual(['move:a2', 'move:a2:with:1']);
    expect(paramOf(s, 'move:a2:with:1')).toEqual({ type: 'count', min: 1, max: 3 });
    s.answer('move:a2:with:1', 2);
    expect([warriorsAt(s.g, 'a1', 1), warriorsAt(s.g, 'a2', 1)]).toEqual([1, 2]);
    expect([s.state.pawns[0], itemsOf(s)]).toEqual([{ at: 'clearing', clearing: 'a2' }, ['boot:e']]);
    expect(s.find('piecesMoved')).toMatchObject([
      {
        actor: 0,
        pieces: [
          { seat: 0, kind: 'pawn', count: 1 },
          { seat: 1, kind: 'warrior', count: 2 },
        ],
      },
    ]);
  });
  test('nobody else comes along, friendly or hostile', () => {
    for (const status of ['indifferent', 'friendly2', 'hostile'] as const) {
      expect(offered(daylight(start({ 1: status })), 'move')).toEqual(['move:b1', 'move:a2', 'move:b2']);
    }
  });
  test('law 1.5.5 and 4.2.1: they are forced, so their own faction must rule either end', () => {
    // The Marquise is tied in a1 now, and only leads in a2.
    const s = daylight(
      start(allied, {
        also(x) {
          put(x, 2, 'warrior', 'a1', 3);
          put(x, 1, 'warrior', 'a2');
        },
      }),
    );
    expect(offered(s, 'move').filter((o) => o.includes('with'))).toEqual(['move:a2:with:1']);
  });
  test('law 1.5.5: allies who rule when tied still do so', () => {
    const s = daylight(start({ 2: 'allied' }, { also: (x) => put(x, 2, 'warrior', 'a1', 3) }));
    expect(offered(s, 'move')).toContain('move:a2:with:2');
  });
  test('law 9.4.2: they may come along on a Slip between clearings, but not into a forest', () => {
    const s = from('birdsong', start(allied, { items: [] }));
    expect(s.options().filter((o) => o.includes('with'))).toEqual([
      'slip:b1:with:1',
      'slip:a2:with:1',
      'slip:b2:with:1',
    ]);
    s.answer('slip:a2:with:1', 3);
    expect(warriorsAt(s.g, 'a2', 1)).toBe(3);
  });
  test('law 9.2.9.3.2: with the extra boot into a hostile clearing', () => {
    const s = daylight(start({ 1: 'allied', 2: 'hostile' }, { items: ['boot1', 'boot2'] }));
    s.answer('move:b1:with:1', 3);
    expect([itemsOf(s), warriorsAt(s.g, 'b1', 1)]).toEqual([['boot1:e', 'boot2:e'], 3]);
  });

  describe('law 8.2.6: into sympathy', () => {
    const into = (relations: Record<Seat, Relationship>, option: string, param?: number) => {
      const s = daylight({
        at: 'a1',
        items: ['boot'],
        relations,
        others: ['marquise', 'mice'],
        also(x) {
          put(x, 1, 'warrior', 'a1', 3);
          put(x, 2, 'warrior', 'a1', 4);
          put(x, 2, 'sympathy', 'a2');
          deal(x, 1, 'make-tea-1');
        },
      });
      return s.answer(option, param);
    };
    test('a pawn alone sets nothing off (FAQ on 8.2.6)', () => {
      expect(into({ 1: 'allied' }, 'move:a2').asked).toEqual(['0 turn.action']);
    });
    test('and neither do warriors of the Alliance itself (FAQ on 9.2.9)', () => {
      const s = into({ 2: 'allied' }, 'move:a2:with:2', 4);
      expect([s.asked, warriorsAt(s.g, 'a2', 2)]).toEqual([['0 turn.action'], 4]);
    });
  });
  test('law 8.2.6 and 1.5.5: the ally who was forced pays Outrage, not the Vagabond', () => {
    const s = daylight({
      at: 'a2',
      items: ['boot'],
      hand: ['make-sword-1'],
      relations: { 1: 'allied' },
      others: ['marquise', 'mice'],
      also(x) {
        put(x, 1, 'warrior', 'a2', 3);
        put(x, 2, 'sympathy', 'a1');
        deal(x, 1, 'make-hammer-1');
      },
    }).answer('move:a1:with:1', 1);
    expect(s.asked).toEqual(['1 mice.outrage']);
  });
  test('law 9.2.9.3.2: a move by a card can take them along too', () => {
    const s = during(start(allied, { items: [] }), (c) => {
      const o = moveOptions(c, 0).find((x) => x.id === 'move:a2:with:1');
      if (o) takeMove(c, 0, o, 2);
    });
    expect(warriorsAt(s.g, 'a2', 1)).toBe(2);
  });
});

describe('law 9.2.9.3: turning hostile', () => {
  test('by any removal of a warrior, but not of other pieces', () => {
    const removing = (name: 'warrior' | 'wood', cause: 'effect' | 'battle') =>
      during({ at: 'a1', relations: { 1: 'allied' }, also: (x) => put(x, 1, name, 'c3') }, (c) => {
        const kind = name === 'wood' ? 'token' : 'warrior';
        removePieces(c, cause, [{ seat: 1, kind, name, count: 1, at: 'c3', by: 0 }]);
      });
    expect(statusOf(removing('warrior', 'effect'))).toBe('hostile');
    expect(statusOf(removing('warrior', 'battle'))).toBe('hostile');
    expect(statusOf(removing('wood', 'effect'))).toBe('allied');
  });
  test('by their own Favor card, everybody hit at once, without Infamy or damage', () => {
    const s = during(
      {
        at: 'a1',
        items: ['boot'],
        others: ['marquise', 'mice', 'birds'],
        also(x) {
          put(x, 1, 'warrior', 'a1', 2);
          put(x, 2, 'warrior', 'b2');
          put(x, 3, 'roost', 'c3');
        },
      },
      (c) => removeAllEnemies(c, 0, ['a1', 'b2', 'c3']),
    );
    expect([1, 2, 3].map((x) => statusOf(s, x))).toEqual(['hostile', 'hostile', 'indifferent']);
    expect([scoreOf(s), itemsOf(s)]).toEqual([1, ['boot']]);
  });
  test('not when somebody else removes them', () => {
    const s = visiting({ at: 'a1', others: ['birds'], also: (x) => put(x, 2, 'warrior', 'a1') }, (c) =>
      removePieces(c, 'effect', [{ seat: 2, kind: 'warrior', name: 'warrior', count: 1, at: 'a1', by: 0 }]),
    );
    expect(statusOf(s, 2, 1)).toBe('indifferent');
  });
  test('it ends what Aids had begun', () => {
    const s = generous({ 1: 'friendly1' }, { items: ['boot1', 'boot2', 'crossbow'] });
    s.answer('aid:1:make-sword-1', ['boot1']);
    expect(relation(s)?.aided).toBe(1);
    expect(relation(s.answer('strike:1:warrior'))).toEqual({ status: 'hostile', aided: 0, needed: null });
  });
});

describe('law 9.2.2.1: full removal', () => {
  const items = ['boot', 'sword', 'tea', 'torch:e', 'hammer:d'];
  test('the pawn stays, and its owner damages three items of their choice', () => {
    const s = visiting({ at: 'a1', items }, (c) => removeAllEnemies(c, 0, ['a1', 'b2']));
    expect(s.asked).toEqual(['1 vagabond.damage']);
    expect(paramOf(s, 'damage')).toMatchObject({ size: 3, of: ['boot', 'sword', 'tea', 'torch'] });
    s.answer('damage', ['boot', 'tea', 'torch']);
    expect(itemsOf(s, 1)).toEqual(['boot:d', 'sword', 'tea:d', 'torch:ed', 'hammer:d']);
    expect(s.state.pawns[1]).toEqual({ at: 'clearing', clearing: 'a1' });
  });
  test('with three or fewer left, all of them', () => {
    const s = visiting({ at: 'a1', items: ['boot', 'sword'] }, (c) => removeAllEnemies(c, 0, ['a1']));
    expect([itemsOf(s, 1), s.asked]).toEqual([['boot:d', 'sword:d'], ['0 idle']]);
    const none = visiting({ at: 'a1', items: ['boot:d'] }, (c) => removeAllEnemies(c, 0, ['a1']));
    expect(none.find('itemsChanged')).toEqual([]);
  });
  test('only in their clearing, and only by an enemy', () => {
    const elsewhere = visiting({ at: 'a1', items }, (c) => removeAllEnemies(c, 0, ['b2']));
    const inForest = visiting({ forest: 'west', items }, (c) => removeAllEnemies(c, 0, ['a1', 'b2']));
    const byPartner = visiting(
      {
        at: 'a1',
        items,
        also(x) {
          const me = x.seats[1];
          if (me) me.victory = { type: 'coalition', card: 'dominance-fox', with: 0 };
        },
      },
      (c) => removeAllEnemies(c, 0, ['a1']),
    );
    for (const s of [elsewhere, inForest, byPartner])
      expect([s.asked, itemsOf(s, 1)]).toEqual([['0 idle'], items]);
  });
});

describe('law 9.2.8: dominance only as a coalition', () => {
  const table = (points: number[], others: Start['others'], relations: Start['relations'] = {}) =>
    daylight({
      at: 'a1',
      hand: ['dominance-fox'],
      others,
      relations,
      also: (x) => {
        for (const [seat, n] of points.entries()) Object.assign(x.seats[seat] ?? {}, { score: n });
      },
    });
  const four = ['marquise', 'mice', 'birds'];
  test('with the player who has the fewest points, in a game of four', () => {
    const s = table([10, 5, 3, 4], four);
    expect(offered(s, 'formCoalition')).toEqual(['dominance:activate:dominance-fox:2']);
    expect(offered(s, 'activateDominance')).toEqual([]);
    expect(offered(table([10, 5, 3], ['marquise', 'mice']), 'formCoalition')).toEqual([]);
    expect(offered(table([9, 5, 3, 4], four), 'formCoalition')).toEqual([]);
  });
  test('law 9.2.9.3.4: a hostile partner is indifferent again, and others stay as they were', () => {
    const join = (status: Relationship) =>
      statusOf(table([10, 3, 5, 5], four, { 1: status }).answer('dominance:activate:dominance-fox:1'));
    expect(join('hostile')).toBe('indifferent');
    expect(join('friendly2')).toBe('friendly2');
  });
  test('partners are no enemies, and win together', () => {
    const s = during(
      {
        at: 'b2',
        items: ['sword', 'crossbow'],
        others: four,
        also(x) {
          put(x, 1, 'warrior', 'b2');
          const [me] = x.seats;
          if (me) me.victory = { type: 'coalition', card: 'dominance-fox', with: 1 };
        },
      },
      (c) => score(c, [{ seat: 1, points: 30, reason: 'test' }]),
    );
    expect(s.state.winners).toEqual([1, 0]);
    const menu = daylight({
      at: 'b2',
      items: ['sword', 'crossbow'],
      others: four,
      also(x) {
        put(x, 1, 'warrior', 'b2');
        const [me] = x.seats;
        if (me) me.victory = { type: 'coalition', card: 'dominance-fox', with: 1 };
      },
    });
    expect([...offered(menu, 'battle'), ...offered(menu, 'strike')]).toEqual([]);
  });
});

describe('law 9.2.9.3.1: infamy', () => {
  const fight = (
    relation: Relationship,
    warriors: number,
    wood: number,
    dice: [number, number],
    extra: Partial<Start> = {},
  ) =>
    during(
      {
        at: 'c3',
        items: ['sword1', 'sword2', 'sword3:e', 'sword4:d', 'boot', 'tea', 'torch'],
        relations: { 1: relation },
        ...extra,
        also(x) {
          loadDice(x, ...dice);
          if (warriors > 0) put(x, 1, 'warrior', 'c3', warriors);
          put(x, 1, 'wood', 'c3', wood);
        },
      },
      (c) => startBattle(c, 0, 1, 'c3'),
    );
  test('each piece of a hostile faction, besides the usual point for a building or token', () => {
    const s = fight('hostile', 1, 5, [3, 0]);
    expect(tokensAt(s.g, 'c3', 1)).toBe(3);
    expect(scoreOf(s)).toBe(3 + 2);
  });
  test('except the warrior that made them hostile', () => {
    const s = fight('friendly1', 2, 5, [3, 0]);
    expect([statusOf(s), scoreOf(s)]).toEqual(['hostile', 2 + 1]);
    expect(scoreOf(fight('friendly1', 1, 0, [3, 0]))).toBe(0);
    expect(scoreOf(fight('hostile', 5, 0, [3, 0]))).toBe(3);
  });
  test('law 9.2.9.3: without a warrior they are not hostile, so there is none', () => {
    const s = fight('indifferent', 0, 5, [2, 0]);
    // Law 4.3.5.2: defenseless.
    expect([statusOf(s), tokensAt(s.g, 'c3', 1), scoreOf(s)]).toEqual(['indifferent', 2, 3]);
  });
  test('only in their own turn: defending makes enemies, but scores nothing', () => {
    const s = visiting(
      {
        at: 'c3',
        items: ['sword1', 'sword2', 'boot'],
        also(x) {
          loadDice(x, 2, 2);
          put(x, 0, 'warrior', 'c3', 5);
        },
      },
      (c) => startBattle(c, 0, 1, 'c3'),
    ).answer('take', { 'item:boot': 1, 'item:sword1': 1 });
    expect(warriorsAt(s.g, 'c3', 0)).toBe(3);
    expect([statusOf(s, 0, 1), scoreOf(s, 1)]).toEqual(['hostile', 0]);
  });
});
