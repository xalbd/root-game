import { describe, expect, test } from 'vitest';
import type { Leader } from '../../src/index.ts';
import { removeAllEnemies, startBattle } from '../../src/kit.ts';
import { deal, loadDice, put, Scene } from '../scene.ts';
import { eyrieIn, lead, order, pointsScored, summaryOf, warriors } from './table.ts';

const LEADERS: Leader[] = ['builder', 'charismatic', 'commander', 'despot'];

describe('crafting items', () => {
  const crafted = (leader: Leader) => {
    const s = eyrieIn('daylight', (x) => {
      lead(x, leader);
      put(x, 0, 'roost', 'a1');
      deal(x, 0, 'make-sword-1');
    }).answer('craft:make-sword-1:roost:a1:0');
    return pointsScored(s);
  };
  test('law 7.2.3 and 7.8.1: one point whatever it says, except with the Builder', () => {
    expect(LEADERS.map(crafted)).toEqual([
      ['2 crafting an item'],
      ['1 crafting an item'],
      ['1 crafting an item'],
      ['1 crafting an item'],
    ]);
  });
});

describe('recruiting', () => {
  test('law 7.8.2: two warriors with the Charismatic, one with the others', () => {
    const placed = LEADERS.map((leader) => {
      const s = eyrieIn('daylight', (x) => {
        lead(x, leader);
        put(x, 0, 'roost', 'a1');
        order(x, 'recruit', 'make-boot-2');
      }).answer('order:make-boot-2:a1');
      return warriors(s, 'a1');
    });
    expect(placed).toEqual([1, 2, 1, 1]);
  });
});

describe('battle', () => {
  const fight = (leader: Leader, attacker: number, dice: [number, number]) =>
    new Scene(
      ['eyrie', 'mice'],
      (x) => {
        lead(x, leader);
        put(x, 0, 'warrior', 'b2', 5);
        put(x, 1, 'warrior', 'b2', 5);
        loadDice(x, ...dice);
      },
      (c) => startBattle(c, attacker, 1 - attacker, 'b2'),
    );
  test('law 7.8.3: the Commander deals an extra hit, but only as attacker', () => {
    const lost = (leader: Leader, attacker: number) => {
      const s = fight(leader, attacker, [1, 1]);
      return [warriors(s, 'b2', 0), warriors(s, 'b2', 1)];
    };
    expect(lost('commander', 0)).toEqual([4, 3]);
    expect(lost('commander', 1)).toEqual([4, 4]);
    expect(lost('despot', 0)).toEqual([4, 4]);
  });

  /** The mice have one warrior and these, and lose three pieces to the Eyrie. */
  const raid = (leader: Leader, names: string[], attacker = 0) =>
    pointsScored(
      new Scene(
        ['eyrie', 'mice'],
        (x) => {
          lead(x, leader);
          put(x, 0, 'warrior', 'b2', 5);
          for (const name of names) put(x, 1, name, 'b2');
          // The mice deal the higher roll as defender (8.2.2).
          loadDice(x, 3, 3);
          if (names.length === 0) put(x, 1, 'warrior', 'b2', 4);
        },
        (c) => startBattle(c, attacker, 1 - attacker, 'b2'),
      ),
    );
  test('law 7.8.4: the Despot scores one more for removing buildings and tokens, once per battle (FAQ)', () => {
    expect(raid('despot', ['base'])).toEqual(['1 removing buildings and tokens', '1 the Despot']);
    expect(raid('despot', ['sympathy'])).toEqual(['1 removing buildings and tokens', '1 the Despot']);
    expect(raid('despot', ['base', 'sympathy'])).toEqual(['2 removing buildings and tokens', '1 the Despot']);
    expect(raid('commander', ['base'])).toEqual(['1 removing buildings and tokens']);
  });
  test('law 7.8.4: not for warriors, but also as defender', () => {
    expect(raid('despot', [])).toEqual([]);
    expect(raid('despot', ['warrior', 'base'], 1)).toEqual([
      '1 removing buildings and tokens',
      '1 the Despot',
    ]);
  });
  test('law 7.8.4: only in battle', () => {
    const s = new Scene(
      ['eyrie', 'mice'],
      (x) => {
        lead(x, 'despot');
        put(x, 1, 'base', 'b2');
      },
      (c) => removeAllEnemies(c, 0, ['b2']),
    );
    expect(pointsScored(s)).toEqual(['1 removing buildings and tokens']);
  });
  test('law 7.8.4: nothing for what the other side removes', () => {
    const s = new Scene(
      ['eyrie', 'mice'],
      (x) => {
        lead(x, 'despot');
        put(x, 0, 'roost', 'b2');
        put(x, 1, 'warrior', 'b2', 3);
        loadDice(x, 3, 3);
      },
      (c) => startBattle(c, 1, 0, 'b2'),
    );
    expect(pointsScored(s)).toEqual([]);
    expect(pointsScored(s, 1)).toEqual(['1 removing buildings and tokens']);
  });
});

describe('Evening', () => {
  test('law 7.6: points for the roosts on the map, then cards, then down to five', () => {
    const s = eyrieIn('evening', (x) => {
      for (const at of ['a1', 'c1', 'c3']) put(x, 0, 'roost', at);
      deal(x, 0, 'make-tea-1', 'make-tea-2', 'make-tea-3', 'make-sword-1');
    });
    expect(summaryOf(s)).toMatchObject({ points: 2, draw: 2 });
    expect(pointsScored(s)).toEqual(['2 roosts']);
    expect(s.asked).toEqual(['0 hand.discard']);
    expect(s.decision().lawRef).toBe('7.6.2');
    expect(s.order('scored', 'cardMoved')).toEqual(['scored', 'cardMoved', 'cardMoved']);
    s.answer('discard', ['make-tea-2']);
    expect(s.state.hands[0]).toHaveLength(5);
  });
});
