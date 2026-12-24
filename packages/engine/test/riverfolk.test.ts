import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type {
  CardId,
  ClearingId,
  FactionId,
  GameState,
  Phase,
  RiverfolkSummary,
  Seat,
} from '../src/index.ts';
import {
  battleOptions,
  removeAllEnemies,
  rulerOf,
  startBattle,
  takeRandomCard,
  warriorsAt,
} from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, deal, equip, loadDice, put, Scene } from './scene.ts';

/*
 * The Autumn map. The river runs from Rabbit 2 through Rabbit 4, Mouse 7 and Mouse 11 to Rabbit 9.
 * Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12.
 */
type Arrange = (s: GameState) => void;
type Boxes = Record<string, Record<Seat, number>>;

/** Warriors on the board of the Riverfolk in seat 0, out of their owners' supplies. */
function fill(s: GameState, boxes: Boxes, seat = 0) {
  for (const [box, purse] of Object.entries(boxes)) {
    for (const [owner, count] of Object.entries(purse)) {
      const { supply } = s.seats[Number(owner)] as GameState['seats'][number];
      supply.warrior = (supply.warrior ?? 0) - count;
      Object.assign(s.seats[seat]?.boxes?.[box] as object, { [owner]: count });
    }
  }
}
const costs = (s: GameState, card: number, boats: number, mercenaries: number, seat = 0) =>
  Object.assign(s.seats[seat]?.own as object, { costs: { card, boats, mercenaries } });

/** From the start of a phase of `whose` turn. The Riverfolk have seat 0, and ask 1 for a card, 2 for boats, 3 for mercenaries. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], whose: Seat = 0) =>
  new Scene(
    ['riverfolk', ...others],
    (s) => {
      costs(s, 1, 2, 3);
      arrange(s);
      s.turn.seat = whose;
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
const boxes = (s: Scene) => s.state.seats[0]?.boxes as Boxes;
const box = (s: Scene, name: string) => boxes(s)[name];
const supply = (s: Scene, seat: Seat, name = 'warrior') => s.state.seats[seat]?.supply[name];
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as RiverfolkSummary;

const [anvil, crossbow, tea] = ['anvil-fox-1', 'foxfolk-steel-fox-1', 'root-tea-mouse-1'] as [
  CardId,
  CardId,
  CardId,
];

describe('setup', () => {
  test('law 11.3.1 and 11.3.3: 15 warriors and 3 trade posts of each suit', () => {
    const post = { kind: 'token', count: 3, leavesForGood: true };
    expect(factions.find((f) => f.id === 'riverfolk')?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 15 },
      'post-fox': post,
      'post-rabbit': post,
      'post-mouse': post,
    });
  });
  test('law 11.3.2, 11.3.4 and 11.3.5: 4 warriors on the river, 3 payments and a cost for each service', () => {
    const s = new Scene(
      ['riverfolk', 'alliance'],
      (x) => {
        x.stack = [
          { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
          { id: 1, kind: 'setup', step: 'next', data: 0 },
        ];
        x.nextFrameId = 2;
      },
      undefined,
      autumnWorld,
    );
    expect(s.options()).toEqual(['start:c2', 'start:c4', 'start:c7', 'start:c9', 'start:c11']);
    s.answer('start:c4').answer('start:c4').answer('start:c7').answer('start:c9');
    expect(['c4', 'c7', 'c9'].map((at) => warriors(s, at))).toEqual([2, 1, 1]);
    expect(box(s, 'payments')).toEqual({ 0: 3 });
    expect(supply(s, 0)).toBe(8);
    expect(s.options()).not.toContain('continue');
    s.answer('price:card:4').answer('price:boats:1').answer('price:mercenaries:2');
    expect(summaryOf(s).costs).toEqual({ card: 4, boats: 1, mercenaries: 2 });
    s.answer('price:card:3').answer('continue');
    expect(summaryOf(s).costs.card).toBe(3);
  });
});

describe('abilities', () => {
  test('law 11.2.2: along the river without rule, along paths only with it', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c7');
      for (const at of ['c4', 'c7', 'c8', 'c11', 'c12']) put(x, 1, 'warrior', at, 3);
      fill(x, { funds: { 0: 2 } });
    });
    expect(starting(s, 'move:').toSorted()).toEqual(['move:c7:c11', 'move:c7:c4']);
    s.answer('move:c7:c11', 1);
    expect(warriors(s, 'c11')).toBe(1);
  });
  test('law 11.2.3: everyone sees their hand, and which card is taken from it at random', () => {
    const s = new Scene(
      ['riverfolk', 'marquise', 'eyrie'],
      (x) => {
        deal(x, 0, anvil, tea);
        deal(x, 1, crossbow);
      },
      (c) => void takeRandomCard(c, 0, { zone: 'hand', seat: 1 }),
      autumnWorld,
    );
    const taken = s.find('cardMoved')[0]?.card;
    for (const viewer of [2, null]) {
      expect(s.view(viewer).seats[0]?.hand).toHaveLength(1);
      expect(s.view(viewer).seats[1]?.hand).toBeUndefined();
      expect(s.sentTo(viewer)).toContain(taken);
      expect(s.sentTo(viewer)).not.toContain(crossbow);
    }
  });
  test('law 11.2.3: nobody waits for an ambush that everyone sees they do not have', () => {
    const fight = (...cards: CardId[]) =>
      new Scene(
        ['riverfolk', 'marquise'],
        (x) => {
          deal(x, 0, ...cards);
          put(x, 0, 'warrior', 'c6');
          put(x, 1, 'warrior', 'c6', 3);
          loadDice(x, 0, 0);
        },
        (c) => startBattle(c, 1, 0, 'c6'),
        autumnWorld,
      );
    expect(fight(anvil).asked).toEqual(['0 idle']);
    expect(fight('ambush-fox-1').asked).toEqual(['0 battle.ambush']);
  });
  test('law 11.2.3: whoever attacks them is told which ambushes they could play', () => {
    const s = new Scene(
      ['riverfolk', 'marquise', 'eyrie'],
      (x) => {
        deal(x, 0, 'ambush-fox-1', 'ambush-mouse-1', anvil);
        deal(x, 2, 'ambush-rabbit-1');
        for (const seat of [0, 1, 2]) put(x, seat, 'warrior', 'c6');
      },
      undefined,
      autumnWorld,
    );
    const [otters, birds] = battleOptions(s.g, 1).map((o) => o.battle);
    expect(otters?.ambushes).toEqual(['ambush-fox-1']);
    expect(birds).not.toHaveProperty('ambushes');
  });
  test('law 11.2.5.1: a removed trade post is gone, and costs half of the funds, rounded up', () => {
    const s = new Scene(
      ['riverfolk', 'marquise'],
      (x) => {
        put(x, 0, 'post-fox', 'c6');
        fill(x, { funds: { 1: 5 }, payments: { 1: 2 }, committed: { 0: 2 } });
      },
      (c) => removeAllEnemies(c, 1, ['c6']),
      autumnWorld,
    );
    expect(box(s, 'funds')).toEqual({ 1: 2 });
    expect(box(s, 'payments')).toEqual({ 1: 2 });
    expect(supply(s, 0, 'post-fox')).toBe(2);
    expect(summaryOf(s).posts.fox).toEqual({ empty: 1, gone: 1 });
    expect(score(s, 1)).toBe(1);
  });
  test('law 11.2.5.1: they choose which funds, for each post', () => {
    const s = new Scene(
      ['riverfolk', 'marquise'],
      (x) => {
        put(x, 0, 'post-fox', 'c6');
        put(x, 0, 'post-fox', 'c1');
        fill(x, { funds: { 0: 2, 1: 3 } });
      },
      (c) => removeAllEnemies(c, 1, ['c1', 'c6']),
      autumnWorld,
    );
    expect(s.asked).toEqual(['0 riverfolk.disruption']);
    expect(s.decision().options[0]?.param).toMatchObject({ total: 3, max: { 0: 2, 1: 3 } });
    s.answer('lose', { 0: 1, 1: 2 });
    expect(s.asked).toEqual(['0 riverfolk.disruption']);
    s.answer('lose', { 1: 1 });
    expect(box(s, 'funds')).toEqual({ 0: 1 });
    expect(supply(s, 1)).toBe(25);
  });
});

describe('services', () => {
  const buying = (arrange: Arrange, others?: FactionId[]) => from('birdsong', arrange, others, 1);

  test('law 11.2.6 and 11.2.6.1: at the start of Birdsong, for warriors from the supply', () => {
    const s = buying((x) => deal(x, 0, anvil, tea));
    expect(s.asked).toEqual(['1 riverfolk.services']);
    expect(s.options()).toEqual([
      `buy-card:${anvil}`,
      `buy-card:${tea}`,
      'buy-boats',
      'buy-mercenaries',
      'continue',
    ]);
    s.answer(`buy-card:${anvil}`);
    expect(s.state.hands).toEqual([[tea], [anvil]]);
    expect(box(s, 'payments')).toEqual({ 1: 1 });
    expect(supply(s, 1)).toBe(24);
    // Only one, without a trade post.
    expect(s.asked).not.toContain('1 riverfolk.services');
  });
  test('law 11.2.6.2: one more for each clearing with a trade post and their pieces', () => {
    const s = buying((x) => {
      deal(x, 0, anvil, tea);
      put(x, 0, 'post-fox', 'c6');
      put(x, 0, 'post-mouse', 'c5');
      put(x, 0, 'post-mouse', 'c3');
      put(x, 1, 'warrior', 'c6');
      put(x, 1, 'sawmill', 'c5');
    });
    expect(summaryOf(s).perTurn).toEqual({ 1: 3 });
    s.answer(`buy-card:${anvil}`).answer(`buy-card:${tea}`).answer('buy-mercenaries');
    expect(box(s, 'payments')).toEqual({ 1: 5 });
    expect(s.asked).not.toContain('1 riverfolk.services');
  });
  test('law 11.2.6.1: nothing that they cannot pay', () => {
    const s = buying((x) => {
      deal(x, 0, anvil);
      put(x, 1, 'warrior', 'c6', 23);
    });
    expect(s.options()).toEqual([`buy-card:${anvil}`, 'buy-boats', 'continue']);
    expect(reason(s, 'buy-mercenaries')).toContain('3 warriors');
  });
  test('law 11.2.6.3 and 11.2.7.3.2: the Vagabond exhausts items, for Riverfolk warriors, and gets no Mercenaries', () => {
    const s = buying(
      (x) => {
        deal(x, 0, anvil);
        x.pawns[1] = { at: 'clearing', clearing: 'c6' };
        equip(x, 1, 'sword', 'boot', 'torch');
      },
      ['vagabond'],
    );
    expect(s.options()).toEqual([`buy-card:${anvil}`, 'buy-boats', 'continue']);
    expect(reason(s, 'buy-mercenaries')).toBe('The Vagabond cannot buy Mercenaries.');
    s.answer('buy-boats', ['sword', 'torch']);
    expect(s.find('itemsChanged')[0]).toMatchObject({ seat: 1, ids: ['sword', 'torch'], exhausted: true });
    expect(box(s, 'payments')).toEqual({ 0: 2 });
  });
  test('law 11.2.7.2: rivers are paths until the end of the turn, but still need rule', () => {
    const s = buying((x) => {
      put(x, 1, 'warrior', 'c4');
      put(x, 1, 'warrior', 'c11');
      put(x, 0, 'warrior', 'c11', 2);
      put(x, 0, 'warrior', 'c7', 2);
      put(x, 0, 'warrior', 'c9', 2);
    }).answer('buy-boats');
    const moves = starting(s, 'move:');
    expect(moves).toContain('move:c4:c2');
    expect(moves).toContain('move:c4:c7');
    expect(moves).not.toContain('move:c11:c9');
    expect(summaryOf(s).hired).toEqual({ by: 1, services: ['boats'] });
    s.answer('end');
    expect(s.state.turn.seat).toBe(0);
    expect(summaryOf(s).hired).toBeNull();
  });
  test('law 11.2.7.3: hired warriors rule for whoever hired them, but not in Birdsong', () => {
    const s = new Scene(
      ['riverfolk', 'marquise'],
      (x) => {
        costs(x, 1, 2, 3);
        put(x, 0, 'warrior', 'c6', 2);
        x.turn.seat = 1;
        x.turn.phase = 'birdsong';
        Object.assign(x.seats[0]?.own as object, {
          hired: { by: 1, turn: x.turn.number, services: ['mercenaries'] },
        });
      },
      undefined,
      autumnWorld,
    );
    expect(rulerOf(s.g, 'c6')).toBe(0);
    s.state.turn.phase = 'daylight';
    expect(rulerOf(s.g, 'c6')).toBe(1);
    s.state.turn.phase = 'evening';
    expect(rulerOf(s.g, 'c6')).toBe(1);
    s.state.turn.number += 1;
    expect(rulerOf(s.g, 'c6')).toBe(0);
  });

  /** In the Daylight of the Marquise in seat 1, who has hired them, against the Eyrie in seat 2. */
  const hired = (arrange: Arrange, act: ConstructorParameters<typeof Scene>[2], third: FactionId = 'eyrie') =>
    new Scene(
      ['riverfolk', 'marquise', third],
      (x) => {
        x.turn.seat = 1;
        x.turn.phase = 'daylight';
        Object.assign(x.seats[0]?.own as object, {
          hired: { by: 1, turn: x.turn.number, services: ['mercenaries'] },
        });
        arrange(x);
      },
      act,
      autumnWorld,
    );
  test('law 11.2.7.3 and 11.2.7.3.1: they add to the roll, and take every second hit', () => {
    const s = hired(
      (x) => {
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6', 1);
        put(x, 2, 'warrior', 'c6', 3);
        loadDice(x, 3, 2);
      },
      (c) => startBattle(c, 1, 2, 'c6'),
    );
    expect(warriors(s, 'c6', 2)).toBe(0);
    expect(warriors(s, 'c6', 1)).toBe(0);
    expect(warriors(s, 'c6', 0)).toBe(1);
    expect(s.find('battleJoined')).toHaveLength(1);
  });
  test('law 11.2.7.3.1: an odd hit falls on their own warriors, and buildings come last of all', () => {
    const s = hired(
      (x) => {
        put(x, 0, 'warrior', 'c6', 1);
        put(x, 1, 'warrior', 'c6', 2);
        put(x, 1, 'sawmill', 'c6', 1);
        put(x, 2, 'warrior', 'c6', 3);
        loadDice(x, 3, 3);
      },
      (c) => startBattle(c, 1, 2, 'c6'),
    );
    expect([0, 1].map((seat) => warriors(s, 'c6', seat))).toEqual([0, 0]);
    expect(s.state.board.c6?.buildings).toHaveLength(1);
  });
  test('FAQ on 11.2.7: a battle with hired warriors alone', () => {
    const s = hired(
      (x) => {
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 2, 'warrior', 'c6', 2);
        loadDice(x, 2, 1);
      },
      (c) => {
        startBattle(c, 1, 2, 'c6');
      },
    );
    expect(warriors(s, 'c6', 2)).toBe(0);
    expect(warriors(s, 'c6', 0)).toBe(1);
  });
  test('law 11.2.7.3: not against the Riverfolk themselves', () => {
    const s = hired(
      (x) => {
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6', 1);
        loadDice(x, 3, 0);
      },
      (c) => startBattle(c, 1, 0, 'c6'),
    );
    // One warrior of their own, so one hit at most.
    expect(warriors(s, 'c6', 0)).toBe(1);
    expect(s.find('battleJoined')).toHaveLength(0);
  });
  test('law 11.2.7.3: they are no enemy pieces, but trade posts are', () => {
    const s = hired(
      (x) => {
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 0, 'post-fox', 'c6');
        put(x, 2, 'warrior', 'c6', 2);
      },
      (c) => removeAllEnemies(c, 1, ['c6']),
    );
    expect([0, 2].map((seat) => warriors(s, 'c6', seat))).toEqual([2, 0]);
    expect(s.state.board.c6?.tokens).toEqual([]);
  });
  test('law 11.2.7.3.2: the Vagabond does not turn hostile to them', () => {
    const s = hired(
      (x) => {
        x.pawns[2] = { at: 'clearing', clearing: 'c6' };
        equip(x, 2, 'sword', 'sword2');
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6', 2);
        loadDice(x, 2, 2);
      },
      (c) => startBattle(c, 1, 2, 'c6'),
      'vagabond',
    );
    while (s.asked[0] === '2 battle.hits') s.answer('take', { 'item:sword': 1, 'item:sword2': 1 });
    expect([0, 1].map((seat) => warriors(s, 'c6', seat))).toEqual([1, 1]);
    const turned = s.find('faction').filter((e) => e.event.type === 'relationshipChanged');
    expect(turned.map((e) => e.event.seat)).toEqual([1]);
  });
});

describe('birdsong', () => {
  test('law 11.4.1: two warriors if nobody paid', () => {
    const s = from('birdsong', () => {});
    expect(box(s, 'funds')).toEqual({ 0: 2 });
  });
  test('law 11.4.2 and 11.4.3: a point for two funds, before everything becomes funds', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'post-fox', 'c6');
      fill(x, { funds: { 0: 2, 1: 3 }, payments: { 1: 1 }, committed: { 0: 2 }, 'track-fox': { 1: 1 } });
    });
    expect(score(s)).toBe(2);
    expect(boxes(s)).toEqual({
      funds: { 0: 4, 1: 5 },
      payments: {},
      committed: {},
      'track-fox': {},
      'track-rabbit': {},
      'track-mouse': {},
    });
  });
  test('law 11.4.2: no dividends without a trade post on the map', () => {
    const s = from('birdsong', (x) => fill(x, { funds: { 0: 6 }, payments: { 1: 1 } }));
    expect(score(s)).toBe(0);
  });
});

describe('daylight', () => {
  test('law 11.5.1, 11.5.2 and 11.5.4: a fund is committed for a move, a battle or a card', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c7', 2);
      put(x, 1, 'warrior', 'c4');
      fill(x, { funds: { 0: 3 } });
      loadDice(x, 0, 0);
    });
    s.answer('move:c7:c4', 1).answer('battle:c4:1').answer('draw');
    expect(box(s, 'committed')).toEqual({ 0: 3 });
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.options()).toEqual(['end']);
    expect(reason(s, 'move')).toBe('You have no funds.');
  });
  test('law 11.5: they choose whose warrior it is, or do something else after all', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c7', 2);
      fill(x, { funds: { 0: 1, 1: 1 } });
    });
    s.answer('move:c7:c4', 2);
    expect(s.asked).toEqual(['0 riverfolk.pay']);
    s.answer('back');
    expect(warriors(s, 'c7')).toBe(2);
    s.answer('move:c7:c4', 2).answer('pay', { 1: 1 });
    expect(warriors(s, 'c4')).toBe(2);
    expect(box(s, 'committed')).toEqual({ 1: 1 });
  });
  test('law 11.5.3: crafting takes empty spaces of the tracks, once each, and funds go there', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, anvil, tea, crossbow);
      put(x, 0, 'post-fox', 'c6');
      fill(x, { funds: { 0: 3 } });
    });
    // One empty fox space: the anvil costs 1 fox, the crossbow 2, the tea 1 mouse.
    expect(starting(s, 'craft:')).toEqual([`craft:${anvil}:track-fox:0`]);
    s.answer(`craft:${anvil}:track-fox:0`);
    expect(score(s)).toBe(2);
    expect(box(s, 'track-fox')).toEqual({ 0: 1 });
    expect(box(s, 'funds')).toEqual({ 0: 2 });
    expect(starting(s, 'craft:')).toEqual([]);
  });
  test('law 11.5.3: the funds must be enough', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, crossbow);
      put(x, 0, 'post-fox', 'c6');
      put(x, 0, 'post-fox', 'c1');
      fill(x, { funds: { 0: 1 } });
    });
    expect(starting(s, 'craft:')).toEqual([]);
  });
  test('law 11.5.3.1: exporting discards the card for a payment', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, anvil);
      put(x, 0, 'post-fox', 'c6');
      fill(x, { funds: { 1: 1 } });
    }).answer(`export:${anvil}:track-fox:0`);
    expect(score(s)).toBe(0);
    expect(s.state.discard).toEqual([anvil]);
    expect(box(s, 'track-fox')).toEqual({ 1: 1 });
    expect(box(s, 'payments')).toEqual({ 0: 1 });
  });
  test('FAQ on 11.5.3: nothing that could not be crafted can be exported', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, anvil);
      x.items = x.items.filter((i) => i.item !== 'hammer');
      put(x, 0, 'post-fox', 'c6');
      fill(x, { funds: { 0: 1 } });
    });
    expect(starting(s, 'export:')).toEqual([]);
  });
  test('law 11.5.5: a fund goes home for a warrior on the river', () => {
    const s = from('daylight', (x) => fill(x, { funds: { 1: 1 } })).answer('recruit:c9');
    expect(warriors(s, 'c9')).toBe(1);
    expect(supply(s, 1)).toBe(25);
    expect(box(s, 'committed')).toEqual({});
  });
  test('law 11.5.5: with an empty supply, only one of their own will do', () => {
    const s = from('daylight', (x) => {
      fill(x, { funds: { 0: 1, 1: 2 } });
      put(x, 0, 'warrior', 'c12', 14);
    });
    s.answer('recruit:c9');
    expect(box(s, 'funds')).toEqual({ 1: 2 });
    expect(warriors(s, 'c9')).toBe(1);
    expect(starting(s, 'recruit:')).toEqual([]);
  });
  test('law 11.5.6: two funds of whoever rules, for a matching trade post, a warrior and 2 points', () => {
    const s = from('daylight', (x) => {
      put(x, 1, 'warrior', 'c6', 2); // enough funds
      put(x, 0, 'warrior', 'c7'); // one fund only
      put(x, 1, 'warrior', 'c5');
      put(x, 0, 'post-mouse', 'c5'); // has one
      fill(x, { funds: { 0: 1, 1: 2 } });
    });
    expect(starting(s, 'establish:')).toEqual(['establish:c6:fox']);
    s.answer('establish:c6:fox');
    expect(s.state.board.c6?.tokens).toEqual([{ seat: 0, name: 'post-fox' }]);
    expect(warriors(s, 'c6')).toBe(1);
    expect(score(s)).toBe(2);
    expect(box(s, 'funds')).toEqual({ 0: 1 });
    expect(supply(s, 1)).toBe(22);
  });
  test('law 6.2.2: no trade post at the keep', () => {
    const s = from('daylight', (x) => {
      put(x, 1, 'keep', 'c1');
      put(x, 1, 'warrior', 'c1', 2);
      fill(x, { funds: { 1: 2 } });
    });
    expect(starting(s, 'establish:')).toEqual([]);
  });
});

describe('evening', () => {
  test('law 11.6: down to five cards without drawing, then new costs', () => {
    const cards = [anvil, tea, crossbow, 'ambush-fox-1', 'ambush-mouse-1', 'sappers-bird-1'];
    const s = from('evening', (x) => deal(x, 0, ...cards));
    expect(s.asked).toEqual(['0 hand.discard']);
    s.answer('discard', [anvil]);
    expect(s.state.hands[0]).toHaveLength(5);
    s.answer('price:mercenaries:4').answer('end');
    expect(summaryOf(s).costs).toEqual({ card: 1, boats: 2, mercenaries: 4 });
    expect(s.state.turn.seat).toBe(1);
  });
});
