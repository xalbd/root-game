import { describe, expect, test } from 'vitest';
import type { Relationship, Seat } from '../../src/index.ts';
import { battleOptions, startBattle, warriorsAt } from '../../src/kit.ts';
import { forecastFor } from '../../src/rules/inBattle.ts';
import { deal, loadDice, put, type Scene } from '../scene.ts';
import { daylight, during, itemsOf, offered, refused, type Start, statusOf, visiting } from './table.ts';

type Dice = [number, number];
const hits = (s: Scene) => s.find('diceRolled').at(-1)?.hits;
const takes = (s: Scene, seat?: Seat) => s.decision(seat).options[0]?.param;

describe('law 9.5.2: battle', () => {
  test('a sword starts a battle with any enemy in the clearing', () => {
    const start: Start = {
      at: 'b2',
      items: ['sword1', 'sword2:e', 'boot'],
      others: ['marquise', 'mice', 'birds'],
      also(x) {
        loadDice(x, 0, 0);
        put(x, 1, 'warrior', 'b2');
        put(x, 2, 'sympathy', 'b2');
        put(x, 3, 'warrior', 'a1');
      },
    };
    const s = daylight(start);
    expect(offered(s, 'battle')).toEqual(['battle:b2:1', 'battle:b2:2']);
    s.answer('battle:b2:1');
    expect(itemsOf(s)).toEqual(['sword1:e', 'sword2:e', 'boot']);
    refused(s, 'battle', /sword/, '9.5.2');
    refused(daylight({ ...start, at: 'c1' }), 'battle', /No enemy/, '9.5.2');
  });
  test('law 4.3: others can battle the pawn, but only in a clearing', () => {
    const start: Start = { at: 'a1', also: (x) => put(x, 0, 'warrior', 'a1') };
    expect(battleOptions(visiting(start, () => {}).g, 0).map((o) => o.target)).toEqual([1]);
    expect(battleOptions(visiting({ ...start, forest: 'west' }, () => {}).g, 0)).toEqual([]);
  });
});

describe('alone in battle', () => {
  const attack = (items: string[], dice: Dice, warriors = 5) =>
    during(
      {
        at: 'b2',
        items,
        also(x) {
          loadDice(x, ...dice);
          put(x, 1, 'warrior', 'b2', warriors);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
  const defend = (items: string[], dice: Dice, hand: string[] = []) =>
    visiting(
      {
        at: 'b2',
        items,
        hand,
        also(x) {
          loadDice(x, ...dice);
          put(x, 0, 'warrior', 'b2', 5);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );

  test('law 9.2.6: undamaged swords limit rolled hits, face up or down', () => {
    expect(hits(attack(['sword1:e', 'sword2'], [3, 0]))?.attacker).toMatchObject({ rolled: 3, capped: 2 });
    expect(hits(attack(['sword1:d', 'sword2:ed', 'boot'], [3, 0]))?.attacker.capped).toBe(0);
    expect(hits(defend(['sword1', 'sword2:d', 'boot'], [2, 2]))?.defender).toMatchObject({ capped: 1 });
  });
  test('law 9.2.4: defenseless without an undamaged sword, but only as defender', () => {
    expect(hits(defend(['sword:d', 'boot'], [0, 0]))?.attacker.extra).toBe(1);
    expect(hits(defend(['sword:e', 'boot'], [0, 0]))?.attacker.extra).toBe(0);
    expect(hits(attack(['boot'], [0, 0]))?.defender.extra).toBe(0);
  });
  test('law 9.2.7: they choose an undamaged item for each hit', () => {
    const s = defend(['sword:e', 'boot', 'tea', 'coins:d'], [2, 0]);
    expect(takes(s)).toMatchObject({
      type: 'allocate',
      total: 2,
      max: { 'item:sword': 1, 'item:boot': 1, 'item:tea': 1 },
    });
    s.answer('take', { 'item:sword': 1, 'item:tea': 1 });
    // On the side they were on.
    expect(itemsOf(s, 1)).toEqual(['sword:ed', 'boot', 'tea:d', 'coins:d']);
    expect(s.state.pawns[1]).toEqual({ at: 'clearing', clearing: 'b2' });
  });
  test('law 9.2.7: hits beyond the last undamaged item are ignored', () => {
    const s = defend(['sword', 'boot'], [3, 0]);
    expect([itemsOf(s, 1), s.asked]).toEqual([['sword:d', 'boot:d'], ['0 idle']]);
    expect(defend([], [3, 3]).find('itemsChanged')).toEqual([]);
  });
  test('law 4.3.6: damage and hits land at the same moment', () => {
    const s = attack(['sword'], [3, 1], 1);
    expect([itemsOf(s), warriorsAt(s.g, 'b2', 1)]).toEqual([['sword:d'], 0]);
  });
  test('law 4.3.1.2: an ambush damages items first, and fewer swords hit less, but the pawn fights on', () => {
    const s = during(
      {
        at: 'b2',
        items: ['sword1', 'sword2'],
        also(x) {
          put(x, 1, 'warrior', 'b2', 3);
          deal(x, 1, 'ambush-fox-0');
          loadDice(x, 3, 0);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    ).answer('ambush:ambush-fox-0');
    expect(itemsOf(s)).toEqual(['sword1:d', 'sword2:d']);
    expect(hits(s)?.attacker).toMatchObject({ rolled: 3, capped: 0 });
  });
  test('law 9.2.9.3: an ambush by the Vagabond makes the attacker hostile', () => {
    const s = defend(['sword', 'boot'], [0, 0], ['ambush-fox-0']);
    expect(s.asked).toEqual(['1 battle.ambush']);
    s.answer('ambush:ambush-fox-0');
    expect([warriorsAt(s.g, 'b2', 0), statusOf(s, 0, 1)]).toEqual([3, 'hostile']);
  });
});

describe('law 9.2.9.2.3 and 9.2.9.2.4: an ally in battle', () => {
  const at = (more: Partial<Start>, dice: Dice = [0, 0], warriors = 2) => ({
    at: 'b2',
    items: ['sword', 'tea'],
    relations: { 2: 'allied' } as Record<Seat, Relationship>,
    others: ['marquise', 'cats', 'birds'],
    ...more,
    also(x: Parameters<NonNullable<Start['also']>>[0]) {
      loadDice(x, ...dice);
      put(x, 1, 'warrior', 'b2', 6);
      put(x, 2, 'warrior', 'b2', warriors);
      put(x, 2, 'workshop', 'b2');
      put(x, 3, 'warrior', 'b2', 2);
      more.also?.(x);
    },
  });
  const attack = (dice?: Dice, more: Partial<Start> = {}, against = 1, warriors?: number) =>
    during(at(more, dice, warriors), (c) => startBattle(c, 0, against, 'b2'));

  test('they may call one Allied faction with warriors there, before any ambush', () => {
    const s = attack([0, 0], { also: (x) => deal(x, 1, 'ambush-fox-0') });
    expect(s.asked).toEqual(['0 vagabond.ally']);
    expect(s.options()).toEqual(['with:2', 'alone']);
    expect(s.answer('with:2').asked).toEqual(['1 battle.ambush']);
    expect(s.find('battleJoined')).toMatchObject([{ seat: 2 }]);
  });
  test('nobody is asked without such an ally', () => {
    for (const status of ['indifferent', 'friendly2', 'hostile'] as const) {
      expect(attack([0, 0], { relations: { 2: status } }).asked).toEqual(['0 idle']);
    }
  });
  test('law 9.2.9.2.3: not when attacking that ally, but another ally may be attacked together', () => {
    expect(attack([0, 0], {}, 2).asked).toEqual(['0 idle']);
    const s = attack([0, 0], { relations: { 1: 'allied', 2: 'allied', 3: 'allied' } }, 2);
    expect(s.options()).toEqual(['with:1', 'with:3', 'alone']);
  });
  test('law 9.2.9.2.3: only as the attacker', () => {
    const s = visiting(
      {
        at: 'b2',
        items: ['sword'],
        relations: { 2: 'allied' },
        others: ['cats'],
        also(x) {
          loadDice(x, 0, 0);
          put(x, 0, 'warrior', 'b2');
          put(x, 2, 'warrior', 'b2');
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect(s.asked).toEqual(['0 idle']);
  });
  test('their warriors and undamaged swords limit rolled hits together', () => {
    expect(hits(attack([3, 0]).answer('with:2'))?.attacker).toMatchObject({ rolled: 3, capped: 3 });
    expect(hits(attack([3, 0]).answer('alone'))?.attacker).toMatchObject({ rolled: 3, capped: 1 });
  });
  test('what is said before the battle counts their warriors apart', () => {
    const forecast = (against: number) => forecastFor(during(at({}), () => {}).g, 0, against, 'b2');
    expect(forecast(1)).toMatchObject({ rolled: { attacker: 1 }, helpers: [{ seat: 2, rolled: 3 }] });
    expect(forecast(2).helpers).toEqual([]);
  });
  test('hits can be split between items and their warriors, not their buildings', () => {
    const s = attack([2, 2]).answer('with:2');
    expect(takes(s)).toMatchObject({
      total: 2,
      max: { 'item:sword': 1, 'item:tea': 1, '2:warrior:warrior': 2 },
    });
    expect(Object.keys((takes(s) as { max: object }).max)).toHaveLength(3);
  });
  test('more hits on the ally than on items end the friendship when the battle ends', () => {
    const outcome = (taken: Record<string, number>, dice: Dice = [2, 2]) =>
      statusOf(attack(dice).answer('with:2').answer('take', taken), 2);
    expect(outcome({ '2:warrior:warrior': 2 })).toBe('hostile');
    expect(outcome({ '2:warrior:warrior': 1, 'item:tea': 1 })).toBe('allied');
    expect(outcome({ 'item:sword': 1, 'item:tea': 1 })).toBe('allied');
    expect(outcome({ '2:warrior:warrior': 1, 'item:tea': 1, 'item:sword': 1 }, [3, 3])).toBe('allied');
  });
  test('the hits of an ambush count in the same sum', () => {
    const fight = (first: Record<string, number>, second: Record<string, number>) =>
      statusOf(
        attack([1, 1], { also: (x) => deal(x, 1, 'ambush-fox-0') }, 1, 4)
          .answer('with:2')
          .answer('ambush:ambush-fox-0')
          .answer('take', first)
          .answer('take', second),
        2,
      );
    expect(fight({ '2:warrior:warrior': 1, 'item:tea': 1 }, { '2:warrior:warrior': 1 })).toBe('hostile');
    expect(fight({ '2:warrior:warrior': 1, 'item:tea': 1 }, { 'item:sword': 1 })).toBe('allied');
  });
  test('law 4.3.6: they fall to the defender, who scores nothing for them', () => {
    const s = attack([2, 2]).answer('with:2').answer('take', { '2:warrior:warrior': 2 });
    const lost = s.find('piecesRemoved').flatMap((e) => e.pieces);
    expect(lost).toContainEqual({ seat: 2, kind: 'warrior', name: 'warrior', count: 2, at: 'b2', by: 1 });
    expect(s.state.seats[1]?.score).toBe(0);
  });
  test('law 9.2.7: with everything lost, further hits are ignored', () => {
    const s = attack([3, 3], { items: ['sword'] }, 1, 1).answer('with:2');
    expect([itemsOf(s), warriorsAt(s.g, 'b2', 2), s.asked]).toEqual([['sword:d'], 0, ['0 idle']]);
    // One hit each is not more.
    expect(statusOf(s, 2)).toBe('allied');
  });
});
