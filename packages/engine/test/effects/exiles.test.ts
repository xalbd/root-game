import { describe, expect, test } from 'vitest';
import type { Ctx, GameState } from '../../src/index.ts';
import {
  adjacentTo,
  drawCards,
  moveOptions,
  removePieces,
  rulerOf,
  startBattle,
  warriorsAt,
} from '../../src/kit.ts';
import { craftFor, deal, equip, exilesWorld, loadDice, put, type Scene } from '../scene.ts';
import type { StubFaction } from '../stubs/index.ts';
import * as table from './table.ts';
import { at, craft, items, removed, scores, stackDeck } from './table.ts';

type Arrange = (s: GameState) => void;
const scene = (factions: StubFaction[], arrange: Arrange, run?: (c: Ctx) => void) =>
  table.scene(factions, arrange, run, exilesWorld);
const playing = (factions: StubFaction[], arrange: Arrange) => table.playing(factions, arrange, exilesWorld);
const use = (card: string, option = 'use') => `use:${card}:${option}`;
const usable = (s: Scene, card: string) =>
  s
    .options()
    .filter((o) => o.startsWith(`use:${card}:`))
    .map((o) => o.slice(`use:${card}:`.length));
const coffins = (s: Scene, seat: number) => s.state.seats[seat]?.boxes?.coffins ?? {};
const supply = (s: Scene, seat: number) => s.state.seats[seat]?.supply.warrior;

describe('cards that change a rule', () => {
  test('Boat Builders: rivers are paths, for their owner alone', () => {
    const s = scene(['cats', 'birds'], (x) => craftFor(x, 0, 'boat-builders-bird-1'));
    const extra = (seat: number) =>
      adjacentTo(s.g, 'c4', seat).filter((x) => !adjacentTo(s.g, 'c4').includes(x));
    expect(extra(0).length).toBeGreaterThan(0);
    expect(extra(1)).toEqual([]);
  });
  test('Boat Builders and Corvid Planners: rule still matters for the first, not for the second', () => {
    const from = (card: string) => {
      const s = scene(['cats', 'birds'], (x) => {
        craftFor(x, 0, card);
        put(x, 0, 'warrior', 'c6');
        for (const c of ['c4', 'c5', 'c6', 'c7', 'c9', 'c11']) put(x, 1, 'warrior', c, 2);
      });
      return moveOptions(s.g, 0).length;
    };
    expect(from('boat-builders-bird-1')).toBe(0);
    expect(from('corvid-planners-bird-1')).toBe(5);
  });
  test('Soup Kitchens: each token counts twice towards rule', () => {
    const s = scene(['mice', 'cats'], (x) => {
      craftFor(x, 0, 'soup-kitchens-bird-1');
      put(x, 0, 'sympathy', 'c1');
      put(x, 1, 'warrior', 'c1');
      put(x, 0, 'sympathy', 'c2');
      put(x, 1, 'warrior', 'c2', 2);
    });
    expect([rulerOf(s.g, 'c1'), rulerOf(s.g, 'c2')]).toEqual([0, null]);
  });
  test('Tunnels: clearings with crafting pieces are adjacent, but rule is still needed', () => {
    const s = scene(['cats', 'birds'], (x) => {
      craftFor(x, 0, 'tunnels-rabbit-1');
      put(x, 0, 'workshop', 'c1');
      put(x, 0, 'workshop', 'c10');
      put(x, 0, 'warrior', 'c1');
    });
    expect(adjacentTo(s.g, 'c1', 0)).toContain('c10');
    expect(adjacentTo(s.g, 'c1', 1)).not.toContain('c10');
    expect(adjacentTo(s.g, 'c2', 0)).not.toContain('c10');
    expect(moveOptions(s.g, 0).map((o) => o.to)).toContainEqual(at('c10'));
  });
});

describe('crafting items', () => {
  test('Master Engravers score one more point, Murine Broker draws for its owner', () => {
    const s = scene(
      ['cats', 'birds', 'mice'],
      (x) => {
        craftFor(x, 0, 'master-engravers-mouse-1');
        craftFor(x, 1, 'murine-broker-mouse-1');
        deal(x, 0, 'root-tea-mouse-1');
        put(x, 0, 'workshop', 'c3');
        stackDeck(x, 'anvil-fox-1');
      },
      craft('root-tea-mouse-1'),
    );
    expect(scores(s)).toEqual([3, 0, 0]);
    expect(s.state.hands[1]).toEqual(['anvil-fox-1']);
  });
  test('the Broker draws nothing for its own items', () => {
    const s = scene(
      ['cats', 'birds'],
      (x) => {
        craftFor(x, 0, 'murine-broker-mouse-1');
        put(x, 0, 'workshop', 'c3');
        deal(x, 0, 'root-tea-mouse-1');
      },
      craft('root-tea-mouse-1'),
    );
    expect(s.state.hands).toEqual([[], []]);
  });
});

test('Partisans: an extra hit in their suit, then every other card goes', () => {
  const fight = (clearing: string) =>
    scene(
      ['cats', 'birds'],
      (x) => {
        loadDice(x, 1, 0);
        craftFor(x, 0, 'fox-partisans-fox-1');
        deal(x, 0, 'anvil-fox-1', 'root-tea-mouse-1', 'saboteurs-bird-1');
        put(x, 0, 'warrior', clearing, 3);
        put(x, 1, 'warrior', clearing, 3);
      },
      (c) => startBattle(c, 0, 1, clearing),
    );
  const s = fight('c6').answer(use('fox-partisans-fox-1'));
  expect(removed(s)).toEqual([['2 1.warrior c6']]);
  expect(s.state.hands[0]).toEqual(['anvil-fox-1']);
  expect(s.state.seats[0]?.play).toEqual(['fox-partisans-fox-1']);
  expect(fight('c4').asked).toEqual(['0 idle']);
});

describe('Saboteurs', () => {
  test('trade themselves for a crafted card of an enemy, at the start of Birdsong', () => {
    const s = playing(['mice', 'cats', 'birds'], (x) => {
      craftFor(x, 0, 'saboteurs-bird-1');
      craftFor(x, 1, 'tunnels-rabbit-1', 'dominance-fox-1');
    });
    expect(usable(s, 'saboteurs-bird-1')).toEqual(['tunnels-rabbit-1']);
    s.answer(use('saboteurs-bird-1', 'tunnels-rabbit-1'));
    expect(s.state.discard).toEqual(['saboteurs-bird-1', 'tunnels-rabbit-1']);
    expect(s.state.seats[1]?.play).toEqual(['dominance-fox-1']);
  });
  test('send warriors out of the coffins of an enemy', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, 'saboteurs-bird-1');
      craftFor(x, 1, 'coffin-makers-rabbit-1');
      const [mine, theirs] = x.seats;
      if (!mine || !theirs) throw new Error('two seats');
      theirs.boxes = { coffins: { 0: 3 } };
      mine.supply.warrior = 7;
    }).answer(use('saboteurs-bird-1', 'coffin-makers-rabbit-1'));
    expect([coffins(s, 1)[0] ?? 0, supply(s, 0)]).toEqual([0, 10]);
  });
});

describe('Eyrie Émigré', () => {
  const CARD = 'eyrie-emigre-bird-1';
  const start = (arrange: Arrange) =>
    playing(['cats', 'birds'], (x) => {
      craftFor(x, 0, CARD);
      loadDice(x, 1, 0);
      arrange(x);
    });
  test('must move at the end of Birdsong and then battle there', () => {
    const s = start((x) => {
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c7', 1);
    });
    expect(s.asked).toEqual(['0 eyrie-emigre']);
    expect(s.options()).not.toContain('done');
    const to = (c: string) =>
      s.decision().options.find((o) => o.to?.at === 'clearing' && o.to.clearing === c);
    expect(to('c7')?.note).toBeUndefined();
    expect(to('c5')?.note).toMatch(/discards the card/);
    s.answer(to('c7')?.id ?? '', 3);
    expect(s.asked).toEqual(['0 eyrie-emigre']);
    s.answer(s.options()[0] ?? '');
    expect(removed(s)).toEqual([['1 1.warrior c7']]);
    expect([s.state.turn.phase, s.state.seats[0]?.play]).toEqual(['daylight', [CARD]]);
  });
  test('is discarded without a battle, or without a move', () => {
    const moved = start((x) => put(x, 0, 'warrior', 'c6'));
    moved.answer(moved.options()[0] ?? '', 1);
    for (const s of [moved, start(() => {})]) {
      expect([s.state.turn.phase, s.state.seats[0]?.play, s.state.discard]).toEqual(['daylight', [], [CARD]]);
    }
  });
});

describe('False Orders', () => {
  const CARD = 'false-orders-fox-1';
  test('half of the warriors of an enemy, rounded up, whoever rules', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 1, 'warrior', 'c6', 5);
      put(x, 0, 'warrior', 'c6', 5);
      put(x, 0, 'warrior', 'c7', 5);
    });
    expect(usable(s, CARD)).toHaveLength(5);
    s.answer(use(CARD, 'c6:c7:1'));
    expect([warriorsAt(s.g, 'c6', 1), warriorsAt(s.g, 'c7', 1)]).toEqual([2, 3]);
    expect(s.state.discard).toEqual([CARD]);
  });
  test('whoever is moved pays for Outrage (Law 8.2.6)', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 1, 'warrior', 'c6');
      put(x, 0, 'sympathy', 'c7');
      deal(x, 1, 'root-tea-mouse-1', 'anvil-fox-1');
    }).answer(use(CARD, 'c6:c7:1'));
    expect(s.asked).toEqual(['1 mice.outrage']);
  });
});

describe('Swap Meet', () => {
  const CARD = 'swap-meet-rabbit-1';
  test('takes a random card and gives one of any back, once', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'anvil-fox-1');
      deal(x, 1, 'root-tea-mouse-1');
    }).answer(use(CARD, '1'));
    expect(s.asked).toEqual(['0 swap-meet']);
    expect(s.sentTo(null)).not.toContain('root-tea');
    s.answer(s.options().find((o) => o.includes('anvil')) ?? '');
    expect(s.state.hands).toEqual([['root-tea-mouse-1'], ['anvil-fox-1']]);
    expect(usable(s, CARD)).toEqual([]);
  });
  test('needs somebody with a card', () => {
    const s = playing(['mice', 'cats'], (x) => craftFor(x, 0, CARD));
    expect(usable(s, CARD)).toEqual([]);
  });
});

describe('Informants', () => {
  const start = (discarded: string[], run = (c: Ctx) => drawCards(c, 0, 2)) =>
    scene(
      ['cats', 'birds'],
      (x) => {
        craftFor(x, 0, 'informants-fox-1');
        x.turn = { ...x.turn, phase: 'evening' };
        stackDeck(x, 'anvil-fox-1', 'root-tea-mouse-1');
        x.discard = discarded;
      },
      run,
    );
  test('one ambush instead of the whole draw', () => {
    const s = start(['ambush-fox-1', 'crossbow-mouse-1']);
    expect(s.options()).toHaveLength(2);
    s.answer(s.options()[1] ?? '');
    expect([s.state.hands[0], s.state.discard]).toEqual([['ambush-fox-1'], ['crossbow-mouse-1']]);
    expect(start(['ambush-fox-1']).answer('draw').state.hands[0]).toHaveLength(2);
  });
  test('without an ambush there is nothing to ask, nor for others', () => {
    expect(start(['crossbow-mouse-1']).state.hands[0]).toHaveLength(2);
    expect(start(['ambush-fox-1'], (c) => drawCards(c, 1, 1)).state.hands[1]).toHaveLength(1);
  });
});

test('Charm Offensive: a card for you and a point for somebody else', () => {
  const CARD = 'charm-offensive-rabbit-1';
  const s = playing(['mice', 'cats', 'birds'], (x) => {
    craftFor(x, 0, CARD);
    stackDeck(x, 'anvil-fox-1', 'root-tea-mouse-1');
  });
  s.answer('done').answer('done');
  expect([s.state.turn.phase, usable(s, CARD)]).toEqual(['evening', ['1', '2']]);
  s.answer(use(CARD, '2'));
  expect(scores(s)).toEqual([0, 0, 1]);
  expect(s.state.hands[0]).toContain('anvil-fox-1');
});

test('League of Adventurous Mice: exhaust a crafted item to move or battle', () => {
  const CARD = 'league-of-adventurous-mice-mouse-1';
  const s = playing(['mice', 'cats'], (x) => {
    craftFor(x, 0, CARD);
    equip(x, 0, 'boot', 'tea');
    put(x, 0, 'warrior', 'c6', 2);
    put(x, 1, 'warrior', 'c6');
  }).answer('done');
  s.answer(use(CARD, 'tea'));
  expect(items(s, 0).map((i) => i.exhausted)).toEqual([false, true]);
  expect(new Set(s.decision().options.map((o) => o.action))).toEqual(new Set(['move', 'battle']));
  s.answer(s.options()[0] ?? '', 1);
  expect([s.asked, usable(s, CARD)]).toEqual([['0 mice.daylight'], []]);
});

describe('Propaganda Bureau', () => {
  const CARD = 'propaganda-bureau-fox-1';
  test('law 21.23: a warrior changes sides for a matching card, unless ours can’t be placed there', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'anvil-fox-1');
      for (const c of ['c1', 'c4', 'c6']) put(x, 1, 'warrior', c, 2);
      put(x, 1, 'keep', 'c1');
    }).answer('done');
    expect(usable(s, CARD)).toEqual(['c6:1']);
    s.answer(use(CARD, 'c6:1'));
    s.answer(s.options()[0] ?? '');
    expect([warriorsAt(s.g, 'c6', 0), warriorsAt(s.g, 'c6', 1), s.state.discard]).toEqual([
      1,
      1,
      ['anvil-fox-1'],
    ]);
  });
});

describe('Coffin Makers', () => {
  const CARD = 'coffin-makers-rabbit-1';
  const lose = (c: Ctx, seat: number, count: number, replaced = false) =>
    removePieces(c, 'effect', [
      { seat, kind: 'warrior', name: 'warrior', count, at: 'c4', by: 0, ...(replaced && { replaced: true }) },
    ]);
  test('keep every warrior removed from the map, their own too, but none that is replaced', () => {
    const start = (seat: number, replaced = false) =>
      scene(
        ['mice', 'birds'],
        (x) => {
          craftFor(x, 0, CARD);
          put(x, seat, 'warrior', 'c4', 3);
        },
        (c) => lose(c, seat, 3, replaced),
      );
    expect([coffins(start(1), 0), supply(start(1), 1)]).toEqual([{ 1: 3 }, 17]);
    expect(coffins(start(0), 0)).toEqual({ 0: 3 });
    expect([coffins(start(1, true), 0), supply(start(1, true), 1)]).toEqual([{}, 20]);
  });
  test('law 6.2.3: those that go to the keep instead aren’t kept', () => {
    const start = () =>
      scene(
        ['mice', 'cats'],
        (x) => {
          craftFor(x, 0, CARD);
          put(x, 1, 'keep', 'c1');
          put(x, 1, 'warrior', 'c4', 3);
          deal(x, 1, 'swap-meet-rabbit-1');
        },
        (c) => lose(c, 1, 3),
      );
    const healed = start();
    healed.answer(healed.options().find((o) => o.includes('swap-meet')) ?? '');
    expect([warriorsAt(healed.g, 'c1', 1), coffins(healed, 0)]).toEqual([3, {}]);
    expect(coffins(start().answer('decline'), 0)).toEqual({ 1: 3 });
  });
  test('a point for five at the start of Birdsong, and all go home', () => {
    const s = playing(['mice', 'cats', 'birds'], (x) => {
      craftFor(x, 0, CARD);
      const [a, b, c] = x.seats;
      if (!a || !b || !c) throw new Error('three seats');
      a.boxes = { coffins: { 1: 7, 2: 4 } };
      b.supply.warrior = 9;
      c.supply.warrior = 16;
    });
    expect([scores(s), supply(s, 1), supply(s, 2)]).toEqual([[2, 0, 0], 16, 20]);
  });
  test('who has none left can’t place those in the coffins', () => {
    const s = scene(
      ['mice', 'birds'],
      (x) => {
        craftFor(x, 0, CARD);
        put(x, 1, 'warrior', 'c4', 20);
      },
      (c) => {
        c.push('lab', 'after');
        lose(c, 1, 2);
      },
    );
    expect(supply(s, 1)).toBe(0);
    expect(coffins(s, 0)).toEqual({ 1: 2 });
  });
});
