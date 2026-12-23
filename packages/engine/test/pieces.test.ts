import { describe, expect, test } from 'vitest';
import type { GameState, Trigger } from '../src/index.ts';
import {
  buildingsAt,
  canPlace,
  moveOptions,
  movePieces,
  openSlots,
  payPieces,
  placeName,
  placePieces,
  placesOf,
  removeAllEnemies,
  removePieces,
  rulerOf,
  runTriggers,
  startBattle,
  warriorsAt,
} from '../src/kit.ts';
import { deal, equip, loadDice, pull, put, Scene } from './scene.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

const nothing = () => {};

describe('ruling and placing', () => {
  const rulerWith = (arrange: (s: GameState) => void) =>
    rulerOf(new Scene(['cats', 'birds', 'mice', 'rogue'], arrange).g, 'b2');

  test('law 2.5: warriors and buildings count, tokens and pawns do not', () => {
    const pieces = (s: GameState) => {
      put(s, 0, 'warrior', 'b2');
      put(s, 0, 'workshop', 'b2');
      put(s, 2, 'warrior', 'b2');
      put(s, 2, 'sympathy', 'b2', 3);
      put(s, 3, 'pawn', 'b2');
    };
    expect(rulerWith(pieces)).toBe(0);
    expect(rulerWith((s) => put(s, 2, 'sympathy', 'b2'))).toBeNull();
    expect(rulerWith((s) => put(s, 3, 'pawn', 'b2'))).toBeNull();
  });
  test('law 7.2.2: birds win a tie for the most, but only one that they are in', () => {
    const tie = (birds: number, others: number) =>
      rulerWith((s) => {
        put(s, 0, 'warrior', 'b2', others);
        put(s, 1, 'warrior', 'b2', birds);
        put(s, 2, 'warrior', 'b2', others);
      });
    expect(tie(2, 2)).toBe(1);
    expect(tie(1, 2)).toBeNull();
    expect(rulerWith(nothing)).toBeNull();
  });
  test('a move says who will rule both clearings, for any number that goes', () => {
    const moved = (gone: number) =>
      new Scene(['cats', 'birds'], (x) => {
        put(x, 0, 'warrior', 'a1', 4 - gone);
        put(x, 0, 'warrior', 'b2', gone);
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 1, 'warrior', 'b2');
      }).g;
    const { rule } = moveOptions(moved(0), 0).find((o) => o.id === 'move:a1:b2') ?? {};
    // Birds win ties.
    expect(rule).toEqual([
      { at: 'a1', from: 2, ruler: 1 },
      { at: 'b2', from: 2, ruler: 0 },
    ]);
    for (const n of [0, 1, 2, 3, 4]) {
      const says = (at: string) =>
        (rule?.findLast((r) => r.at === at && r.from <= n) ?? { ruler: rulerOf(moved(0), at) }).ruler;
      expect(['a1', 'b2'].map(says)).toEqual(['a1', 'b2'].map((at) => rulerOf(moved(n), at)));
    }
  });
  test('law 2.2.3: a ruin fills a slot, and buildings only fit in open ones', () => {
    const s = new Scene(['cats', 'birds'], nothing, (c) => {
      expect(placePieces(c, 0, 'workshop', 'b2', 5)).toBe(2);
      expect(placePieces(c, 1, 'roost', 'b2')).toBe(0);
    });
    expect([openSlots(s.g, 'b2'), openSlots(s.g, 'a1'), openSlots(s.g, 'a2')]).toEqual([0, 2, 1]);
  });
  test('law 1.5.4: as many as possible are placed', () => {
    const s = new Scene(['cats', 'birds'], nothing, (c) => {
      expect(placePieces(c, 0, 'warrior', 'a1', 99)).toBe(16);
      expect(placePieces(c, 0, 'warrior', 'a1')).toBe(0);
    });
    expect(warriorsAt(s.g, 'a1', 0)).toBe(16);
  });
  test('law 6.2.2: others cannot place anything at the keep, but they can move there', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        put(x, 0, 'keep', 'a1');
        put(x, 1, 'warrior', 'b1');
      },
      (c) => {
        expect(placePieces(c, 1, 'warrior', 'a1')).toBe(0);
        const pieces = [{ seat: 1, kind: 'warrior' as const, count: 1 }];
        const [from, to] = ['b1', 'a1'].map((clearing) => ({ at: 'clearing' as const, clearing }));
        if (from && to) movePieces(c, { actor: 1, from, to, pieces });
      },
    );
    expect(warriorsAt(s.g, 'a1', 1)).toBe(1);
    expect([canPlace(s.g, 1, 'roost', 'a1'), canPlace(s.g, 0, 'workshop', 'a1')]).toEqual([false, true]);
  });
});

describe('removing', () => {
  test('law 1.5.4 and 3.2.1: everything goes at once, then it scores, then it sets things off', () => {
    const s = new Scene(
      ['birds', 'cats', 'mice', 'rogue'],
      (x) => {
        put(x, 0, 'warrior', 'a1');
        put(x, 1, 'keep', 'a3');
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 1, 'workshop', 'a1');
        put(x, 2, 'sympathy', 'a1');
        put(x, 3, 'pawn', 'a1');
        equip(x, 3, 'sword', 'tea', 'boot', 'torch');
        deal(x, 1, 'make-sword-1');
      },
      (c) => removeAllEnemies(c, 0, ['a1']),
    );
    expect(s.order('piecesRemoved', 'scored', 'cardMoved', 'itemsChanged')).toEqual([
      'piecesRemoved',
      'scored',
    ]);
    expect(s.find('piecesRemoved')[0]?.pieces.map((p) => [p.seat, p.name, p.count])).toEqual([
      [1, 'warrior', 2],
      [1, 'workshop', 1],
      [2, 'sympathy', 1],
    ]);
    expect(s.state.seats[0]?.score).toBe(2);
    expect(warriorsAt(s.g, 'a1', 0)).toBe(1);
    expect(s.state.pawns[3]).toEqual({ at: 'clearing', clearing: 'a1' });
    // Law 1.1.3: three effects, and the current player puts them in order.
    expect(s.asked).toEqual(['0 triggers.order']);
    expect(s.decision().options.map((o) => o.label)).toEqual([
      'Hospitals for a1',
      'Outrage in a1',
      'Damage three items',
    ]);
  });
  test('law 21.8: a partner in a coalition is not an enemy, and scores nobody points', () => {
    const s = new Scene(
      ['birds', 'cats', 'mice', 'rogue'],
      (x) => {
        put(x, 0, 'roost', 'a1');
        put(x, 1, 'workshop', 'a1');
        const rogue = x.seats[3];
        if (rogue) rogue.victory = { type: 'coalition', card: 'dominance-fox', with: 0 };
      },
      (c) => {
        removeAllEnemies(c, 3, ['a1']);
        removePieces(c, 'effect', [{ seat: 0, kind: 'building', name: 'roost', count: 1, at: 'a1', by: 3 }]);
      },
    );
    expect(s.find('piecesRemoved')[0]?.pieces).toMatchObject([{ seat: 1 }]);
    expect(s.find('scored')).toEqual([]);
  });
  test('law 3.2.1: paying with your own buildings and tokens scores nothing', () => {
    const s = new Scene(
      ['mice', 'cats'],
      (x) => put(x, 0, 'sympathy', 'a1', 2),
      (c) => payPieces(c, [{ seat: 0, kind: 'token', name: 'sympathy', count: 2, at: 'a1' }]),
    );
    expect(s.state.seats[0]).toMatchObject({ score: 0, supply: { sympathy: 10 } });
  });
  test('law 1.5.4: what an effect sets off comes before the rest of that effect', () => {
    const s = new Scene(
      ['mice', 'cats'],
      (x) => {
        put(x, 0, 'sympathy', 'c1');
        put(x, 1, 'warrior', 'c1', 3);
        put(x, 1, 'keep', 'a1');
        deal(x, 1, 'make-tea-1');
        x.seats[0]?.piles.supporters?.push(...pull(x, ['make-bag-1', 'spies-1']));
      },
      (c) => c.push('mice.birdsong', 'start'),
    );
    s.answer('revolt:c1');
    expect(s.asked).toEqual(['1 cats.hospitals']);
    expect(placesOf(s.g, 0, 'base')).toEqual([]);
    s.answer('decline');
    expect(buildingsAt(s.g, 'c1', 0, 'base')).toBe(1);
  });
});

describe('the order of effects', () => {
  const favor = (hand: string[]) =>
    new Scene(
      ['birds', 'cats'],
      (x) => {
        put(x, 1, 'keep', 'b1');
        put(x, 1, 'warrior', 'a1', 1);
        put(x, 1, 'warrior', 'c3', 2);
        deal(x, 1, ...hand);
      },
      (c) => removeAllEnemies(c, 0, ['a1', 'c3']),
    );
  test('law 1.1.3: outside a battle the current player decides, whoever the effects belong to', () => {
    const s = favor(['make-sword-1', 'make-boot-2']);
    expect(s.asked).toEqual(['0 triggers.order']);
    s.answer('next:1');
    expect(s.asked).toEqual(['1 cats.hospitals']);
    s.answer('heal:make-sword-1');
    expect(warriorsAt(s.g, 'b1', 1)).toBe(2);
    s.answer('heal:make-boot-2'); // the last one needs no order
    expect(warriorsAt(s.g, 'b1', 1)).toBe(3);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('an effect that an earlier one made impossible is skipped', () => {
    const s = favor(['make-sword-1']).answer('next:0').answer('heal:make-sword-1');
    expect(s.asked).toEqual(['0 idle']);
  });

  const melee = (turn: number) =>
    new Scene(
      ['cats', 'mice', 'birds'],
      (x) => {
        x.turn.seat = turn;
        loadDice(x, 3, 3);
        put(x, 0, 'keep', 'a1');
        put(x, 0, 'warrior', 'b2', 3);
        put(x, 1, 'warrior', 'b2');
        put(x, 1, 'base', 'b2');
        put(x, 1, 'sympathy', 'b2');
        deal(x, 0, 'make-sword-1', 'make-boot-2');
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
  test('law 4.3.6: in battle each side orders its own, and the current player says which side is first', () => {
    for (const turn of [0, 2]) {
      const s = melee(turn);
      expect(s.asked).toEqual([`${turn} triggers.side`]);
      expect(s.decision().options.map((o) => o.label)).toEqual([
        "The attacker's: Hospitals for b2",
        "The defender's: Base b2, Outrage in b2",
      ]);
      s.answer('side:defender');
      expect(s.asked).toEqual(['1 triggers.order']);
      const labels = s.decision().options.map((o) => o.label);
      expect(labels).toEqual(['Base b2', 'Outrage in b2']);
      s.answer(s.options()[0] as string);
      expect(s.asked).toEqual(['0 mice.outrage']);
      s.answer('give:make-boot-2');
      expect(s.asked).toEqual(['0 cats.hospitals']);
    }
  });
  test('nobody is asked to order effects that are the same, or that cannot affect each other', () => {
    const same: Trigger = {
      because: 1,
      kind: 'mice.outrage',
      step: 'start',
      data: { seat: 1, payer: 0, at: 'a1' },
      label: 'Outrage',
    };
    const twice = new Scene(['cats', 'mice'], nothing, (c) => runTriggers(c, [same, same], null));
    expect(twice.asked).toEqual(['0 idle']);
    expect(twice.state.seats[1]?.piles.supporters).toHaveLength(2);

    const rampage = new Scene(
      ['rogue', 'cats', 'birds'],
      (x) => {
        put(x, 1, 'warrior', 'a1');
        put(x, 2, 'warrior', 'a1');
      },
      (c) => removeAllEnemies(c, 0, ['a1']),
    );
    expect(rampage.asked).toEqual(['0 idle']);
    expect(rampage.state.seats[0]?.own).toEqual({ relations: { 1: 'hostile', 2: 'hostile' } });
  });
});

describe('moving', () => {
  const march = (...hand: string[]) =>
    new Scene(
      ['rogue', 'cats', 'mice'],
      (x) => {
        put(x, 0, 'pawn', 'a1');
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 2, 'sympathy', 'b2');
        deal(x, 1, ...hand);
      },
      (c) =>
        movePieces(c, {
          actor: 0,
          from: { at: 'clearing', clearing: 'a1' },
          to: { at: 'clearing', clearing: 'b2' },
          pieces: [
            { seat: 0, kind: 'pawn', count: 1 },
            { seat: 1, kind: 'warrior', count: 2 },
          ],
        }),
    );
  test('faq 8.2.6: whoever’s warriors are moved pays, not whoever forced them', () => {
    const s = march('make-sword-1', 'make-tea-1');
    expect(s.asked).toEqual(['1 mice.outrage']);
    expect(s.options()).toEqual(['give:make-sword-1']);
    s.answer('give:make-sword-1');
    expect(s.state.seats[2]?.piles.supporters).toEqual(['make-sword-1']);
    const sees = [0, 1, 2, null].map((viewer) => s.sentTo(viewer).includes('make-sword-1'));
    expect(sees).toEqual([false, true, true, false]);
  });
  test('law 8.2.6: without a matching card the hand is shown, to one player only', () => {
    const s = march('make-tea-1');
    expect(s.find('handShown')).toMatchObject([{ seat: 1, to: 2, cards: ['make-tea-1'] }]);
    expect(s.state.seats[2]?.piles.supporters).toHaveLength(1);
    const sees = [0, 1, 2, null].map((viewer) => s.sentTo(viewer).includes('make-tea-1'));
    expect(sees).toEqual([false, true, true, false]);
  });
});

test('clearings are named by suit and number, as on the board', () => {
  const g = { s: autumnGame(['cats', 'birds']), rules: realCardRules };
  expect([placeName(g, 'c5'), placeName(g, 'c12')]).toEqual(['Mouse 5', 'Rabbit 12']);
});
