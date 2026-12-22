import { describe, expect, test } from 'vitest';
import { doesRule, moveOptions } from '../../src/kit.ts';
import { autumnWorld, craftFor, put, type Scene } from '../scene.ts';
import { daylight, from, itemsOf, offered, paramOf, refused, type Start, summaryOf } from './table.ts';

const birdsong = (start: Start) => from('birdsong', start);
const evening = (start: Start) => from('evening', start);
const choice = (s: Scene, option: string) => {
  const param = paramOf(s, option);
  return param?.type === 'subset' ? [param.size, param.of] : param;
};

describe('law 9.2.5: tracks and Satchel', () => {
  const of = (...items: string[]) => summaryOf(daylight({ items }));
  test('law 9.2.5.1: tea, coins and bags only work face up and undamaged', () => {
    expect(of('bag', 'bag2', 'coins').itemLimit).toBe(10);
    expect(of('bag:e', 'bag2:d', 'bag3:ed').itemLimit).toBe(6);
    expect([of('coins', 'coins2').draw, of('coins:e', 'coins2:d').draw]).toEqual([3, 1]);
  });
  test('law 9.2.5.1: a track holds three', () => {
    expect(of('bag1', 'bag2', 'bag3', 'bag4').itemLimit).toBe(12);
    expect(of('coins1', 'coins2', 'coins3', 'coins4').draw).toBe(4);
  });
});

describe('law 9.4.1: refresh', () => {
  test('three exhausted items, of their choice', () => {
    const s = birdsong({ items: ['boot:e', 'sword:e', 'torch:e', 'hammer:e', 'crossbow'] });
    expect(s.asked).toEqual(['0 vagabond.refresh']);
    expect(choice(s, 'refresh')).toEqual([3, ['boot', 'sword', 'torch', 'hammer']]);
    s.answer('refresh', ['boot', 'torch', 'hammer']);
    expect(itemsOf(s)).toEqual(['boot', 'sword:e', 'torch', 'hammer', 'crossbow']);
    expect(s.asked).toEqual(['0 vagabond.slip']);
  });
  test('two more for each tea that was face up, not for tea flipped now', () => {
    const tired = ['boot:e', 'sword:e', 'torch:e', 'hammer:e', 'crossbow:e', 'boot2:e'];
    const size = (...tea: string[]) => {
      const c = choice(birdsong({ items: [...tired, ...tea] }), 'refresh');
      return Array.isArray(c) ? c[0] : c;
    };
    expect(size('tea1')).toBe(5);
    expect(size('tea1:e', 'tea2:e')).toBe(3);
    expect(size('tea1:d')).toBe(3);
    expect(size('tea1', 'tea2:e')).toBe(5);
  });
  test('law 9.2.5.1: a fourth tea stays in the Satchel and adds nothing', () => {
    const tired = Array.from({ length: 10 }, (_, i) => `boot${i}:e`).concat('sword:e');
    const s = birdsong({ items: ['tea1', 'tea2', 'tea3', 'tea4', ...tired] });
    expect(paramOf(s, 'refresh')).toMatchObject({ size: 9 });
  });
  test('damaged items can be refreshed too, and stay damaged', () => {
    const s = birdsong({ items: ['boot:ed', 'sword:e', 'torch:e', 'hammer:e'] });
    s.answer('refresh', ['boot', 'sword', 'torch']);
    expect(itemsOf(s)).toEqual(['boot:d', 'sword', 'torch', 'hammer:e']);
  });
  test('nothing is asked when all can be flipped, none are exhausted, or they are all alike', () => {
    const all = birdsong({ items: ['boot:e', 'tea:e', 'sword'] });
    expect(all.asked).toEqual(['0 vagabond.slip']);
    expect(itemsOf(all)).toEqual(['boot', 'tea', 'sword']);
    const none = birdsong({ items: ['boot', 'sword:d'] });
    expect([none.asked, none.find('itemsChanged')]).toEqual([['0 vagabond.slip'], []]);
    const alike = birdsong({ items: ['boot1:e', 'boot2:e', 'boot3:e', 'boot4:e'] });
    expect(itemsOf(alike)).toEqual(['boot1', 'boot2', 'boot3', 'boot4:e']);
  });
});

describe('law 9.4.2 and 9.2.10: slip', () => {
  test('from a clearing into any clearing or forest next to it, or stay', () => {
    const s = birdsong({ at: 'a1' });
    expect(s.options()).toEqual(['slip:b1', 'slip:a2', 'slip:b2', 'slip:north', 'slip:west', 'stay']);
    s.answer('stay');
    expect(s.state.pawns[0]).toEqual({ at: 'clearing', clearing: 'a1' });
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('from a forest into its clearings and the forests one path away', () => {
    const s = birdsong({ forest: 'north' });
    expect(s.options()).toEqual(['slip:a1', 'slip:b1', 'slip:b2', 'slip:north-east', 'slip:west', 'stay']);
    s.answer('slip:west');
    expect(s.state.pawns[0]).toEqual({ at: 'forest', forest: 'west' });
  });
  test('free, even into a hostile clearing', () => {
    const s = birdsong({
      at: 'a1',
      items: ['boot'],
      relations: { 1: 'hostile' },
      also: (x) => put(x, 1, 'warrior', 'b1', 3),
    });
    s.answer('slip:b1');
    expect([itemsOf(s), s.state.pawns[0]]).toEqual([['boot'], { at: 'clearing', clearing: 'b1' }]);
  });
});

describe('law 9.5.1: move', () => {
  const hostile = (items: string[]) =>
    daylight({
      at: 'a1',
      items,
      relations: { 1: 'hostile', 2: 'friendly1' },
      others: ['marquise', 'mice'],
      also(x) {
        put(x, 1, 'warrior', 'b1', 3);
        put(x, 1, 'sawmill', 'a2');
        put(x, 2, 'warrior', 'b2');
      },
    });
  test('law 9.2.3: a boot takes them next door, whoever rules', () => {
    const s = hostile(['boot', 'sword']);
    expect(doesRule(s.g, 2, 'b2')).toBe(true);
    s.answer('move:b2');
    expect([itemsOf(s), s.state.pawns[0]]).toEqual([['boot:e', 'sword'], { at: 'clearing', clearing: 'b2' }]);
    refused(s, 'move', /no face-up, undamaged boot/, '9.5.1');
  });
  test('law 9.2.9.3.2: one more boot into a clearing with hostile warriors, but not for a building', () => {
    expect(offered(hostile(['boot']), 'move')).toEqual(['move:a2', 'move:b2']);
    const s = hostile(['boot1', 'boot2', 'boot3']);
    expect(offered(s, 'move')).toEqual(['move:b1', 'move:a2', 'move:b2']);
    s.answer('move:b1');
    expect(itemsOf(s)).toEqual(['boot1:e', 'boot2:e', 'boot3']);
  });
  test('law 9.2.10: out of a forest, but never into one', () => {
    const s = daylight({ forest: 'south', items: ['boot1', 'boot2'] });
    expect(offered(s, 'move')).toEqual(['move:b2', 'move:b3', 'move:c3']);
    expect(offered(s.answer('move:b3'), 'move')).toEqual(['move:b2', 'move:a3', 'move:c3']);
  });
  test('damaged and exhausted boots carry nobody', () => {
    refused(daylight({ items: ['boot:e', 'boot2:d'] }), 'move', /boot/, '9.5.1');
  });
  test('with every way out hostile, one boot is not enough', () => {
    const s = daylight({
      at: 'a1',
      items: ['boot'],
      relations: { 1: 'hostile' },
      also: (x) =>
        ['b1', 'a2', 'b2'].forEach((at) => {
          put(x, 1, 'warrior', at);
        }),
    });
    refused(s, 'move', /two boots/, '9.5.1');
  });
  test('law 9.2.9.3.2: a move by a card costs no boot, except the extra one', () => {
    const s = hostile(['boot:e']);
    expect(moveOptions(s.g, 0).map((o) => o.id)).toEqual(['move:a2', 'move:b2']);
    expect(moveOptions(hostile(['boot']).g, 0).map((o) => o.id)).toContain('move:b1');
  });
});

describe('law 9.6: evening', () => {
  test('law 9.6.1: resting in a forest repairs and flips all damaged items, and no others', () => {
    const items = ['boot:ed', 'tea:d', 'coins:ed', 'sword:e'];
    const s = evening({ forest: 'west', items });
    expect(itemsOf(s)).toEqual(['boot', 'tea', 'coins', 'sword:e']);
    // Law 9.6.2: the coins are back on their track in time.
    expect(s.state.hands[0]).toHaveLength(2);
    expect(itemsOf(evening({ at: 'a1', items }))).toEqual(items);
  });
  test('law 9.6.2 and 9.6.3: one card and one for each coin, then down to five', () => {
    expect(evening({ items: ['coins1', 'coins2:e', 'coins3:d'] }).state.hands[0]).toHaveLength(2);
    const s = evening({
      items: ['coins1', 'coins2'],
      hand: ['make-tea-1', 'make-tea-2', 'make-tea-3', 'make-boot-1'],
    });
    expect(s.decision()).toMatchObject({ seat: 0, kind: 'hand.discard', lawRef: '9.6.3' });
    s.answer('discard', ['make-tea-1', 'make-tea-2']);
    expect(s.state.hands[0]).toHaveLength(5);
  });
  test('law 9.6.4: six items, not counting those on a track, and the rest are lost for good', () => {
    const items = [
      'boot1',
      'boot2:d',
      'sword1:e',
      'sword2',
      'torch',
      'hammer',
      'crossbow:ed',
      'tea',
      'coins',
    ];
    const s = evening({ items });
    expect(s.asked).toEqual(['0 vagabond.capacity']);
    expect(choice(s, 'remove')).toEqual([1, items.slice(0, 7).map((i) => i.split(':')[0])]);
    s.answer('remove', ['crossbow']);
    expect(itemsOf(s)).toEqual(items.filter((i) => i !== 'crossbow:ed'));
    expect(s.find('itemMoved')).toEqual([
      {
        type: 'itemMoved',
        item: { id: 'crossbow', item: 'crossbow' },
        from: { zone: 'seat', seat: 0 },
        to: { zone: 'box' },
      },
    ]);
    expect(s.state.items.map((i) => i.id)).not.toContain('crossbow');
    expect(s.state.turn.seat).toBe(1);
  });
  test('law 9.6.4: tea and coins in the Satchel or the Damaged box count, and bags make room', () => {
    const seven = ['boot', 'sword', 'torch', 'hammer', 'crossbow', 'tea:e', 'coins:d'];
    expect(evening({ items: seven }).asked).toEqual(['0 vagabond.capacity']);
    expect(evening({ items: [...seven, 'bag'] }).asked).not.toContain('0 vagabond.capacity');
    // An exhausted bag is one more thing to carry.
    expect(paramOf(evening({ items: [...seven, 'bag:e'] }), 'remove')).toMatchObject({ size: 2 });
  });
  test('law 9.2.5.1 and 9.6.4: a fourth bag is carried in the Satchel', () => {
    const eleven = Array.from({ length: 11 }, (_, i) => (i < 6 ? `boot${i}` : `sword${i - 6}`));
    const items = ['bag1', 'bag2', 'bag3', 'bag4', ...eleven];
    expect(evening({ items }).asked).not.toContain('0 vagabond.capacity');
    expect(paramOf(evening({ items: [...items, 'torch'] }), 'remove')).toMatchObject({ size: 1 });
  });
  test('law 9.6.4: at the limit nothing is asked, and nobody else moves on before it', () => {
    const s = evening({ items: ['boot', 'sword', 'torch', 'hammer', 'crossbow', 'tea:e'] });
    expect(s.state.turn.seat).toBe(1);
    expect(s.find('itemMoved')).toEqual([]);
  });
});

describe('with crafted cards', () => {
  test('Cobbler moves them without a boot before they would rest', () => {
    const s = from(
      'evening',
      { forest: 'D', items: ['boot:d'], also: (x) => craftFor(x, 0, 'cobbler-rabbit-1') },
      autumnWorld,
    );
    expect(s.asked).toEqual(['0 turn.effect']);
    s.answer(s.options().find((o) => o.endsWith('move:c5')) ?? '');
    expect([itemsOf(s), s.state.pawns[0]]).toEqual([['boot:d'], { at: 'clearing', clearing: 'c5' }]);
  });
  test('Command Warren battles without a sword to exhaust', () => {
    const s = from(
      'daylight',
      {
        at: 'c1',
        items: ['sword:e'],
        also(x) {
          put(x, 1, 'warrior', 'c1');
          craftFor(x, 0, 'command-warren-rabbit-1');
        },
      },
      autumnWorld,
    );
    s.answer(s.options()[0] ?? '');
    expect(s.find('battleStarted')).toMatchObject([{ attacker: 0, defender: 1 }]);
  });
});
