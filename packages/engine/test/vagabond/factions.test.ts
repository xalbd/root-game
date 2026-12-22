import { describe, expect, test } from 'vitest';
import type { FactionId, GameState } from '../../src/index.ts';
import { craftCard, craftOptions, moveOptions, startBattle, warriorsAt } from '../../src/kit.ts';
import { startOfGame } from '../../src/rules/turn.ts';
import { autumnWorld, deal, loadDice, pull, put, Scene } from '../scene.ts';
import { daylight, during, item, itemsOf, offered, type Start, scoreOf, statusOf } from './table.ts';

/** Next to the other real factions. */

const favorOfTheFoxes = 'favor-of-the-foxes-fox-1';

describe('Marquise de Cat', () => {
  test('law 6.2.3 and 9.2.9.3: Field Hospitals bring warriors back, but their faction is hostile', () => {
    const s = during(
      {
        at: 'b2',
        items: ['sword1', 'sword2'],
        also(x) {
          loadDice(x, 2, 0);
          put(x, 1, 'keep', 'c1');
          put(x, 1, 'warrior', 'b2', 3);
          deal(x, 1, 'make-sword-1');
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    ).answer('decline');
    expect(s.asked).toEqual(['1 marquise.hospitals']);
    expect([statusOf(s), scoreOf(s)]).toEqual(['hostile', 1]);
    expect(warriorsAt(s.answer('heal:make-sword-1').g, 'c1', 1)).toBe(2);
  });
  test('law 9.2.9.3: a Favor card played by the Vagabond makes everybody it hits hostile', () => {
    const s = daylight(
      {
        at: 'c1',
        items: ['hammer1', 'hammer2', 'hammer3'],
        hand: [favorOfTheFoxes],
        others: ['marquise', 'eyrie', 'alliance'],
        also(x) {
          put(x, 1, 'warrior', 'c6', 2);
          put(x, 2, 'roost', 'c8');
          put(x, 3, 'warrior', 'c1');
          put(x, 3, 'sympathy', 'c1');
        },
      },
      autumnWorld,
    );
    s.answer(offered(s, 'craft')[0] ?? '');
    expect([1, 2, 3].map((x) => statusOf(s, x))).toEqual(['hostile', 'indifferent', 'hostile']);
    // The roost and the sympathy, but no Infamy.
    expect([scoreOf(s), itemsOf(s)]).toEqual([2, ['hammer1:e', 'hammer2:e', 'hammer3:e']]);
  });
  test('law 9.2.2.1: a Favor card against the Vagabond damages three items', () => {
    const s = new Scene(
      ['marquise', 'vagabond'],
      (x) => {
        put(x, 1, 'pawn', 'c1');
        x.seats[1]?.items.push(...['boot', 'tea', 'sword', 'torch'].map(item));
        for (const at of ['c1', 'c6', 'c8']) put(x, 0, 'workshop', at);
        deal(x, 0, favorOfTheFoxes);
      },
      (c) => {
        const [o] = craftOptions(c, 0).options;
        if (o) craftCard(c, 0, o);
      },
      autumnWorld,
    );
    expect(s.asked).toEqual(['1 vagabond.damage']);
  });
});

describe('Eyrie Dynasties', () => {
  test('law 1.5.5 and 7.2.2: forced Eyrie warriors rule a tied clearing', () => {
    const together = (tied: FactionId) => {
      const s = daylight({
        at: 'a1',
        items: ['boot'],
        relations: { 1: 'allied' },
        others: [tied, 'mice'],
        also(x) {
          put(x, 1, 'warrior', 'a1', 2);
          put(x, 2, 'warrior', 'a1', 2);
        },
      });
      return offered(s, 'move').filter((o) => o.includes('with')).length;
    };
    expect([together('eyrie'), together('marquise')]).toEqual([3, 0]);
  });
});

describe('Woodland Alliance', () => {
  const start = (more: (s: GameState) => void, relations: Start['relations'] = {}): Start => ({
    at: 'a2',
    items: ['boot', 'crossbow'],
    hand: ['make-sword-1'],
    others: ['marquise', 'alliance'],
    relations,
    also(x) {
      put(x, 2, 'sympathy', 'a1');
      deal(x, 1, 'make-hammer-1');
      more(x);
    },
  });
  test('law 8.2.6: whoever owns the forced warriors pays Outrage', () => {
    const s = daylight(start((x) => put(x, 1, 'warrior', 'a2', 2), { 1: 'allied' }));
    s.answer('move:a1:with:1', 2);
    expect(s.asked).toEqual(['1 alliance.outrage']);
    s.answer('give:make-hammer-1');
    expect([s.asked, s.state.hands[0]]).toEqual([['0 turn.action'], ['make-sword-1']]);
  });
  test('law 8.2.6: Alliance warriors cause none, nor does the pawn (FAQ)', () => {
    const s = daylight(start((x) => put(x, 2, 'warrior', 'a2', 2), { 2: 'allied' }));
    s.answer('move:a1:with:2', 2);
    expect([s.asked, warriorsAt(s.g, 'a1', 2)]).toEqual([['0 turn.action'], 2]);
    const alone = daylight(start(() => {})).answer('move:a1');
    expect(alone.asked).toEqual(['0 turn.action']);
    // Law 9.5.4: sympathy is a piece too.
    expect(offered(alone, 'aid')).toEqual(['aid:2:make-sword-1']);
  });
  test('law 8.2.6: the Vagabond pays for removing sympathy, without becoming hostile', () => {
    const s = daylight({ ...start(() => {}), at: 'a1' }).answer('strike:2:sympathy');
    expect(s.asked).toEqual(['0 alliance.outrage']);
    s.answer('give:make-sword-1');
    expect([scoreOf(s), statusOf(s, 2)]).toEqual([1, 'indifferent']);
  });
  test('law 8.2.2 and 9.2.6: Guerrilla War leaves the attacker the lower roll', () => {
    const s = during(
      {
        at: 'b2',
        items: ['sword1', 'sword2', 'sword3'],
        others: ['alliance'],
        also(x) {
          loadDice(x, 3, 1);
          put(x, 1, 'warrior', 'b2', 5);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect(s.find('diceRolled')[0]?.hits.attacker.capped).toBe(1);
    expect(itemsOf(s)).toEqual(['sword1:d', 'sword2:d', 'sword3:d']);
  });
  test('law 8.4.1 and 9.2.2.1: a revolt damages three items, and the pawn stays', () => {
    const s = new Scene(['alliance', 'vagabond'], (x) => {
      put(x, 0, 'sympathy', 'a1');
      put(x, 1, 'pawn', 'a1');
      x.seats[0]?.piles.supporters?.push(...pull(x, ['make-sword-1', 'make-hammer-1']));
      x.seats[1]?.items.push(...['boot', 'tea', 'sword', 'torch'].map(item));
      x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: startOfGame }];
    });
    const revolt = s.decision().options.find((o) => o.action === 'revolt');
    s.answer(revolt?.id ?? '', revolt?.param ? ['make-sword-1', 'make-hammer-1'] : undefined);
    expect(s.asked).toEqual(['1 vagabond.damage']);
    s.answer('damage', ['boot', 'tea', 'sword']);
    expect(itemsOf(s, 1)).toEqual(['boot:d', 'tea:d', 'sword:d', 'torch']);
    expect(s.state.pawns[1]).toEqual({ at: 'clearing', clearing: 'a1' });
    expect(moveOptions(s.g, 1)).not.toEqual([]);
  });
});
