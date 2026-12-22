import { describe, expect, test } from 'vitest';
import type { ClearingId, GameState } from '../../src/index.ts';
import { rulerOf } from '../../src/kit.ts';
import { revealsNothing } from '../../src/view.ts';
import { deal, equip, pull, put } from '../scene.ts';
import { daylight, itemsOf, offered, paramOf, refused, scoreOf, statusOf, summaryOf } from './table.ts';

const hide = (s: GameState, at: ClearingId, ...items: string[]) =>
  s.board[at]?.ruin?.items.push(...items.map((item) => ({ id: `ruin-${item}`, item: item as 'bag' })));
const discarded = (s: GameState, ...cards: string[]) => s.discard.push(...pull(s, cards));

describe('law 9.5: the menu', () => {
  test('every action that is impossible says why', () => {
    const s = daylight({ forest: 'west' });
    expect(s.options()).toEqual(['end']);
    const { unavailable } = s.decision();
    expect(unavailable.map((u) => u.action).toSorted()).toEqual(
      ['aid', 'battle', 'craft', 'explore', 'hideout', 'move', 'quest', 'repair', 'strike'].toSorted(),
    );
    for (const u of unavailable) expect(u.reason).toMatch(/^[A-Z].*\.$/);
    refused(s, 'aid', /forest/, '9.5.4');
    refused(s, 'craft', /forest/, '9.5.8');
  });
  test('law 9.2.2: a pawn rules nothing and stops nobody', () => {
    const s = daylight({ at: 'a1', also: (x) => put(x, 1, 'warrior', 'a1') });
    expect([rulerOf(s.g, 'a1'), rulerOf(s.g, 'b1')]).toEqual([1, null]);
  });
});

describe('law 9.5.3: explore', () => {
  const start = { at: 'b1', items: ['torch', 'boot'], also: (s: GameState) => hide(s, 'b1', 'bag') };
  test('a torch finds the item, scores a point and opens the slot', () => {
    const s = daylight(start).answer('explore');
    expect(itemsOf(s)).toEqual(['torch:e', 'boot', 'ruin-bag']);
    expect(scoreOf(s)).toBe(1);
    expect(s.state.board.b1?.ruin).toBeNull();
    expect(summaryOf(s).itemLimit).toBe(8);
    expect(s.sentTo(1)).toContain('ruin-bag');
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
  });
  test('it takes a torch and a ruin', () => {
    refused(daylight({ ...start, items: ['torch:e'] }), 'explore', /torch/, '9.5.3');
    refused(daylight({ ...start, at: 'a1' }), 'explore', /no ruin/, '9.5.3');
  });
});

describe('what an option uses up', () => {
  const costOf = (s: ReturnType<typeof daylight>, id: string) =>
    s
      .decision()
      .options.find((o) => o.id === id)
      ?.costs?.map(({ subject }) => ('id' in subject ? subject.id : subject.type));
  test('names the items it turns face down', () => {
    const s = daylight({
      at: 'b1',
      items: ['torch', 'boot', 'tea:e'],
      also: (x) => hide(x, 'b1', 'bag'),
    });
    expect(costOf(s, 'explore')).toEqual(['torch']);
  });
  test('a quest names both of its items', () => {
    const s = daylight({ at: 'a1', items: ['tea', 'boot'], quests: ['errand-fox'] });
    expect(costOf(s, 'quest:errand-fox:points')?.toSorted()).toEqual(['boot', 'tea']);
  });
});

describe('law 9.5.5: quests', () => {
  const fox = ['errand-fox', 'fundraising-fox', 'expel-bandits-mouse'];
  const items = ['tea', 'boot', 'coins', 'sword'];
  test('only with both items ready, in a clearing of its suit', () => {
    const s = daylight({ at: 'a1', items, quests: fox });
    expect(offered(s, 'quest')).toEqual([
      'quest:errand-fox:points',
      'quest:errand-fox:cards',
      'quest:fundraising-fox:points',
      'quest:fundraising-fox:cards',
    ]);
    refused(daylight({ at: 'b1', items, quests: fox }), 'quest', /suit/, '9.5.5');
    const tired = ['tea:e', 'boot', 'coins:d'];
    refused(daylight({ at: 'a1', items: tired, quests: fox }), 'quest', /both items/, '9.5.5');
  });
  test('two of the same item take two of them', () => {
    const quest = (...swords: string[]) =>
      offered(daylight({ at: 'a2', items: swords, quests: ['expel-bandits-mouse'] }), 'quest').length;
    expect([quest('sword1'), quest('sword1', 'sword2')]).toEqual([0, 2]);
  });
  test('the first scores one point, and each later one of that suit one more', () => {
    const s = daylight({
      at: 'a1',
      items: ['tea1', 'tea2', 'boot', 'coins'],
      quests: fox,
      also: (x) => {
        x.seats[0]?.piles.questDeck?.push('give-a-speech-fox');
        x.seats[0]?.piles.questsDone?.push('escort-mouse');
      },
    });
    s.answer('quest:errand-fox:points');
    expect([scoreOf(s), itemsOf(s)]).toEqual([1, ['tea1:e', 'tea2', 'boot:e', 'coins']]);
    expect(summaryOf(s).quests).toEqual({
      open: ['fundraising-fox', 'expel-bandits-mouse', 'give-a-speech-fox'],
      done: ['escort-mouse', 'errand-fox'],
    });
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    s.answer('quest:fundraising-fox:points');
    expect(scoreOf(s)).toBe(3);
    // The quest deck is empty now.
    expect(summaryOf(s).quests.open).toEqual(['expel-bandits-mouse', 'give-a-speech-fox']);
  });
  test('or two cards instead of points', () => {
    const s = daylight({ at: 'a1', items, quests: fox }).answer('quest:errand-fox:cards');
    expect([scoreOf(s), s.state.hands[0]?.length]).toEqual([0, 2]);
    expect(summaryOf(s).quests.done).toEqual(['errand-fox']);
  });
  test('law 3.3.1: without a score marker there are only cards', () => {
    const s = daylight({
      at: 'a1',
      items,
      quests: fox,
      also: (x) => {
        const [me] = x.seats;
        if (me) me.victory = { type: 'coalition', card: 'dominance-fox', with: 1 };
      },
    });
    expect(offered(s, 'quest').every((o) => o.endsWith(':cards'))).toBe(true);
  });
});

describe('law 9.5.6: strike', () => {
  test('a warrior first, and other pieces only if there are none', () => {
    const s = daylight({
      at: 'b2',
      items: ['crossbow1', 'crossbow2', 'crossbow3', 'crossbow4'],
      others: ['marquise', 'mice'],
      also(x) {
        put(x, 1, 'warrior', 'b2');
        put(x, 1, 'sawmill', 'b2');
        put(x, 1, 'wood', 'b2', 2);
        put(x, 2, 'sympathy', 'a1');
      },
    });
    expect(offered(s, 'strike')).toEqual(['strike:1:warrior']);
    s.answer('strike:1:warrior');
    // Law 9.2.9.3 and its FAQ: hostile, but no Infamy outside battle.
    expect([scoreOf(s), statusOf(s), itemsOf(s)[0]]).toEqual([0, 'hostile', 'crossbow1:e']);
    expect(offered(s, 'strike')).toEqual(['strike:1:sawmill', 'strike:1:wood']);
    s.answer('strike:1:wood');
    expect(s.find('piecesRemoved').at(-1)?.pieces).toMatchObject([{ name: 'wood', count: 1, by: 0 }]);
    expect(scoreOf(s)).toBe(1); // 3.2.1 only
  });
  test('law 9.2.9.3: removing a building or token makes nobody hostile', () => {
    const s = daylight({ at: 'a1', items: ['crossbow'], also: (x) => put(x, 1, 'wood', 'a1') });
    s.answer('strike:1:wood');
    expect([scoreOf(s), statusOf(s)]).toEqual([1, 'indifferent']);
  });
  test('law 8.2.6: removing sympathy causes Outrage', () => {
    const s = daylight({
      at: 'a1',
      items: ['crossbow'],
      hand: ['make-sword-1'],
      others: ['mice'],
      also: (x) => put(x, 1, 'sympathy', 'a1'),
    }).answer('strike:1:sympathy');
    expect(s.asked).toEqual(['0 mice.outrage']);
  });
  test('it takes a crossbow and an enemy piece', () => {
    refused(daylight({ items: ['crossbow:d'] }), 'strike', /crossbow/, '9.5.6');
    refused(daylight({ items: ['crossbow'] }), 'strike', /No enemy/, '9.5.6');
  });
});

describe('law 9.5.7: repair', () => {
  test('one damaged item, which stays on its side', () => {
    const s = daylight({ forest: 'west', items: ['hammer1', 'hammer2', 'boot:ed', 'bag:d'] });
    expect(offered(s, 'repair')).toEqual(['repair:boot', 'repair:bag']);
    s.answer('repair:boot');
    expect(itemsOf(s)).toEqual(['hammer1:e', 'hammer2', 'boot:e', 'bag:d']);
    expect(summaryOf(s).itemLimit).toBe(6);
    expect(summaryOf(s.answer('repair:bag')).itemLimit).toBe(8);
  });
  test('it takes a hammer that is not damaged, and something to repair', () => {
    refused(daylight({ items: ['hammer:d', 'boot:d'] }), 'repair', /hammer/, '9.5.7');
    refused(daylight({ items: ['hammer'] }), 'repair', /no damaged/, '9.5.7');
  });
});

describe('law 9.5.8 and 9.2.1: craft', () => {
  const start = { at: 'b1', items: ['hammer1', 'hammer2'], hand: ['make-boot-1', 'make-coins-1'] };
  test('a hammer for each icon, and all of them match the clearing', () => {
    const s = daylight(start);
    expect(
      s
        .options()
        .filter((o) => o.startsWith('craft:'))
        .map((o) => o.split(':')[1]),
    ).toEqual(['make-boot-1', 'make-coins-1']);
    const card = s.options().find((o) => o.startsWith('craft:make-coins-1'));
    s.answer(card ?? '');
    expect(itemsOf(s)).toEqual(['hammer1:e', 'hammer2:e', 'coins-1']);
    expect([scoreOf(s), summaryOf(s).draw, s.state.discard]).toEqual([3, 2, ['make-coins-1']]);
    refused(s, 'craft', /hammer/, '9.5.8');
    refused(daylight({ ...start, at: 'a1', hand: ['make-boot-1'] }), 'craft', /can craft/, '4.1');
  });
  test('law 9.2.1: a hammer works again once it is face up, in the same turn', () => {
    const s = daylight({ ...start, items: ['hammer'], hand: ['make-boot-1', 'make-tea-2'] });
    s.answer(s.options().find((o) => o.startsWith('craft:make-boot-1')) ?? '');
    const [hammer] = s.state.seats[0]?.items ?? [];
    if (hammer) hammer.exhausted = false;
    expect(s.g.rules.factions.vagabond?.crafters(s.g, 0)).toHaveLength(1);
    expect(s.state.turn.activated).toEqual([]);
  });
  test('law 4.1: not in a forest', () => {
    refused(daylight({ ...start, forest: 'north' }), 'craft', /forest/, '9.5.8');
  });
});

describe('law 9.5.9: special actions', () => {
  test('the Thief takes a random card from a player in the clearing', () => {
    const s = daylight({
      character: 'thief',
      at: 'a1',
      items: ['torch'],
      others: ['marquise', 'cats', 'birds'],
      also(x) {
        put(x, 1, 'wood', 'a1');
        put(x, 2, 'warrior', 'a1');
        deal(x, 1, 'make-tea-1', 'make-tea-2');
        deal(x, 3, 'make-tea-3');
      },
    });
    expect(offered(s, 'steal')).toEqual(['steal:1']);
    expect(offered(s, 'hideout').concat(offered(s, 'dayLabor'))).toEqual([]);
    s.answer('steal:1');
    const [stolen] = s.state.hands[0] ?? [];
    expect(['make-tea-1', 'make-tea-2']).toContain(stolen);
    expect(s.state.hands[1]).toHaveLength(1);
    expect(itemsOf(s)).toEqual(['torch:e']);
    for (const viewer of [null, 2]) expect(s.sentTo(viewer)).not.toContain(stolen);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    refused(s, 'steal', /torch/, '9.5.9');
  });
  test('the Tinker takes a matching card from the discard pile', () => {
    const s = daylight({
      character: 'tinker',
      at: 'a1',
      items: ['torch'],
      also: (x) => discarded(x, 'make-sword-1', 'make-boot-1', 'armorers-1'),
    });
    // Law 2.1.1: birds match everything.
    expect(offered(s, 'dayLabor')).toEqual(['dayLabor:make-sword-1', 'dayLabor:armorers-1']);
    s.answer('dayLabor:armorers-1');
    expect([s.state.hands[0], s.state.discard]).toEqual([['armorers-1'], ['make-sword-1', 'make-boot-1']]);
    const empty = daylight({ character: 'tinker', items: ['torch'] });
    refused(empty, 'dayLabor', /discard pile/, '9.5.9');
  });
  test('the Ranger repairs three items, on the side they are on, and Daylight ends', () => {
    const items = ['torch', 'boot:ed', 'sword:d', 'tea:d', 'bag:d'];
    const s = daylight({ at: 'a1', items });
    expect(paramOf(s, 'hideout')).toMatchObject({ size: 3, of: ['boot', 'sword', 'tea', 'bag'] });
    s.answer('hideout', ['boot', 'sword', 'bag']);
    expect(itemsOf(s)).toEqual(['torch:e', 'boot:e', 'sword', 'tea:d', 'bag']);
    expect(s.find('phaseStarted').map((e) => `${e.seat} ${e.phase}`)).toContain('0 evening');
    expect(s.state.hands[0]).toHaveLength(1);
  });
  test('the Ranger repairs fewer if there are fewer (law 1.5.4), but not none', () => {
    const s = daylight({ items: ['torch', 'boot:d'] }).answer('hideout');
    expect(itemsOf(s)).toEqual(['torch:e', 'boot']);
    refused(daylight({ items: ['torch', 'boot'] }), 'hideout', /no damaged/, '9.5.9');
  });
});

describe('law 9.5.4: aid', () => {
  const start = {
    at: 'a1',
    items: ['boot', 'tea'],
    hand: ['make-sword-1', 'make-boot-1', 'armorers-1'],
    others: ['marquise', 'mice', 'birds'],
    also(x: GameState) {
      put(x, 1, 'wood', 'a1');
      put(x, 2, 'warrior', 'a1');
      put(x, 3, 'warrior', 'b1');
      equip(x, 1, 'sword', 'coins');
    },
  };
  test('a card that matches the clearing, to any player with a piece there, for any item', () => {
    const s = daylight(start);
    expect(offered(s, 'aid')).toEqual([
      'aid:1:make-sword-1',
      'aid:1:armorers-1',
      'aid:2:make-sword-1',
      'aid:2:armorers-1',
    ]);
    expect(paramOf(s, 'aid:1:armorers-1')).toMatchObject({ type: 'subset', size: 1, of: ['boot', 'tea'] });
    s.answer('aid:1:armorers-1', ['tea']);
    expect([itemsOf(s), s.state.hands[1]]).toEqual([['boot', 'tea:e'], ['armorers-1']]);
    for (const viewer of [null, 2]) expect(s.sentTo(viewer)).not.toContain('armorers-1');
  });
  test('then one of their crafted items, face up, or nothing', () => {
    const s = daylight(start).answer('aid:1:make-sword-1', ['boot']);
    expect(s.asked).toEqual(['0 vagabond.aid']);
    expect(s.options()).toEqual(['take:sword', 'take:coins', 'nothing']);
    s.answer('take:coins');
    expect([itemsOf(s), itemsOf(s, 1), summaryOf(s).draw]).toEqual([
      ['boot:e', 'tea', 'coins'],
      ['sword'],
      2,
    ]);
    const none = daylight(start).answer('aid:1:make-sword-1', ['boot']).answer('nothing');
    expect([itemsOf(none, 1), statusOf(none)]).toEqual([['sword', 'coins'], 'friendly1']);
  });
  test('without crafted items nothing is asked', () => {
    const s = daylight(start).answer('aid:2:make-sword-1', ['boot']);
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('it takes an item, a player and a matching card', () => {
    refused(daylight({ ...start, items: ['boot:e', 'tea:d'] }), 'aid', /item/, '9.5.4');
    refused(daylight({ ...start, at: 'c3' }), 'aid', /No other player/, '9.5.4');
    refused(daylight({ ...start, hand: ['make-boot-1'] }), 'aid', /no card/, '9.5.4');
  });
});
