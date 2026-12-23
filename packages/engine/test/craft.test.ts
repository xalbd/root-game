import { describe, expect, test } from 'vitest';
import type { Crafter, Ctx, GameState } from '../src/index.ts';
import { craftCard, craftOptions } from '../src/kit.ts';
import { payments } from '../src/rules/craft.ts';
import { craftFor, deal, equip, put, Scene } from './scene.ts';

const craft =
  (card: string, seat = 0) =>
  (c: Ctx) => {
    const o = craftOptions(c, seat).options.find((x) => x.id.startsWith(`craft:${card}:`));
    if (!o) throw new Error(`${card} can't be crafted`);
    craftCard(c, seat, o);
  };
const canCraft = (s: Scene, seat = 0) =>
  [...new Set(craftOptions(s.g, seat).options.map((o) => o.id.split(':')[1]))].toSorted();

describe('paying', () => {
  const crafter = (id: string, suit: 'fox' | 'mouse'): Crafter => ({ id, suits: [suit] });
  test('law 4.1.1: every way to pay that differs by suit, and nothing twice', () => {
    const ready = [crafter('f1', 'fox'), crafter('f2', 'fox'), crafter('m1', 'mouse')];
    const ways = (...cost: ('fox' | 'mouse' | 'rabbit' | 'any')[]) =>
      payments(cost, ready).map((w) => w.map((x) => x.id).join('+'));
    expect(ways('any')).toEqual(['f1', 'm1']);
    expect(ways('any', 'fox')).toEqual(['f1+f2', 'f1+m1']);
    expect(ways('fox', 'fox', 'fox')).toEqual([]);
    expect(ways('rabbit')).toEqual([]);
    expect(ways('any', 'any', 'any')).toEqual(['f1+f2+m1']);
  });
  test('law 4.1.1: each piece can be activated once per turn', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        put(x, 0, 'workshop', 'a1');
        deal(x, 0, 'make-boot-2', 'make-sword-1', 'make-tea-1');
      },
      craft('make-boot-2'),
    );
    expect(s.state.turn.activated).toEqual(['workshop:a1:0']);
    expect(s.view(null).seats[0]?.crafting).toEqual({});
    expect(s.view(null).clearings.find((c) => c.id === 'a1')?.buildings).toEqual([
      { seat: 0, name: 'workshop', activated: true },
    ]);
    expect(canCraft(s)).toEqual([]);
    expect(craftOptions(s.g, 0).unavailable).toMatchObject([{ action: 'craft', lawRef: '4.1' }]);
  });
  test('law 9.2.1: hammers are exhausted instead, and all have the suit of the pawn’s clearing', () => {
    const s = new Scene(
      ['rogue', 'cats'],
      (x) => {
        put(x, 0, 'pawn', 'a1');
        equip(x, 0, 'hammer1', 'hammer2');
        deal(x, 0, 'make-sword-1', 'favor-fox-1', 'make-tea-1');
      },
      craft('favor-fox-1'),
    );
    expect(s.find('itemsChanged')).toMatchObject([{ ids: ['hammer1', 'hammer2'], exhausted: true }]);
    expect(s.state.turn.activated).toEqual([]);
    expect(canCraft(s)).toEqual([]);
  });
});

describe('what a card does', () => {
  const workshops = (s: GameState) => {
    for (const at of ['a1', 'b1', 'c1']) put(s, 0, 'workshop', at);
  };
  test('law 4.1.2: an item leaves the supply, scores, and the card is discarded', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        workshops(x);
        deal(x, 0, 'make-sword-1');
      },
      craft('make-sword-1'),
    );
    expect(s.state.seats[0]).toMatchObject({ score: 2, items: [{ item: 'sword' }], play: [] });
    expect(s.state.items.filter((i) => i.item === 'sword')).toHaveLength(1);
    expect(s.state.discard).toEqual(['make-sword-1']);
  });
  test('law 7.2.3: birds score one point for an item, whatever it says', () => {
    const s = new Scene(
      ['birds', 'cats'],
      (x) => {
        put(x, 0, 'roost', 'a1');
        deal(x, 0, 'make-sword-1');
      },
      craft('make-sword-1'),
    );
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('law 4.1.2: a card for an item that ran out cannot be crafted', () => {
    const s = new Scene(['cats', 'birds'], (x) => {
      workshops(x);
      deal(x, 0, 'make-tea-1');
      x.items = x.items.filter((i) => i.item !== 'tea');
    });
    expect(craftOptions(s.g, 0)).toMatchObject({
      options: [],
      unavailable: [{ reason: 'The item is no longer in the supply.' }],
    });
  });
  test('law 4.1.3 and 4.1.4: a lasting effect stays in play, and a second one like it is not allowed', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        workshops(x);
        put(x, 0, 'workshop', 'c1');
        deal(x, 0, 'sappers-1', 'sappers-2', 'scouts-1');
      },
      craft('sappers-1'),
    );
    expect(s.state.seats[0]?.play).toEqual(['sappers-1']);
    expect(canCraft(s)).toEqual(['scouts-1']);
  });
  test('law 4.1.2: a card is discarded after its effect, and everything that sets off, is resolved', () => {
    const s = new Scene(
      ['cats', 'mice'],
      (x) => {
        workshops(x);
        put(x, 1, 'sympathy', 'a1');
        deal(x, 0, 'favor-fox-1', 'make-sword-1');
      },
      craft('favor-fox-1'),
    );
    expect(s.asked).toEqual(['0 mice.outrage']);
    expect([s.state.seats[0]?.play, s.state.discard]).toEqual([['favor-fox-1'], []]);
    s.answer('give:make-sword-1');
    expect([s.state.seats[0]?.play, s.state.discard]).toEqual([[], ['favor-fox-1']]);
  });
  test('an effect that this version does not know cannot be crafted', () => {
    const s = new Scene(['cats', 'birds'], (x) => {
      workshops(x);
      craftFor(x, 0, 'scouts-1');
      deal(x, 0, 'armorers-1');
    });
    const { armorers, ...effects } = s.g.rules.effects;
    expect(armorers).toBeDefined();
    expect(canCraft(s)).toEqual(['armorers-1']);
    expect(craftOptions({ s: s.state, rules: { ...s.g.rules, effects } }, 0).options).toEqual([]);
  });
});
