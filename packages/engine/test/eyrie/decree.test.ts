import { describe, expect, test } from 'vitest';
import type { FactionId, GameState } from '../../src/index.ts';
import { craftFor, deal, loadDice, put } from '../scene.ts';
import {
  doomed,
  eyrieIn,
  lead,
  leave,
  order,
  reasons,
  roosts,
  said,
  setScore,
  summaryOf,
  warriors,
} from './table.ts';

/** Daylight with an empty hand, so that it starts with the Decree. */
const daylight = (arrange: (s: GameState) => void, factions?: FactionId[]) =>
  eyrieIn('daylight', arrange, factions);

describe('crafting', () => {
  test('law 7.2.1 and 7.5.1: by activating roosts, before the Decree and not after', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'roost', 'c1');
      deal(x, 0, 'make-sword-1', 'make-tea-1', 'make-boot-1', 'make-hammer-1');
    });
    expect(s.asked).toEqual(['0 eyrie.craft']);
    expect(s.options()).toEqual([
      'craft:make-sword-1:roost:a1:0',
      'craft:make-tea-1:roost:c1:0',
      'craft:make-hammer-1:roost:a1:0',
      'craft:make-hammer-1:roost:c1:0',
      'resolve',
    ]);
    s.answer('craft:make-sword-1:roost:a1:0');
    expect(s.options()).toEqual(['craft:make-tea-1:roost:c1:0', 'craft:make-hammer-1:roost:c1:0', 'resolve']);
    s.answer('resolve');
    expect(s.asked).toEqual(['0 eyrie.decree']);
    expect(s.options().filter((o) => o.startsWith('craft'))).toEqual([]);
  });
  test('others can’t tell that nothing in hand can be crafted', () => {
    const seen = (card: string) => {
      const s = daylight((x) => {
        put(x, 0, 'roost', 'a1');
        deal(x, 0, card);
      });
      expect(s.asked).toEqual(['0 eyrie.craft']);
      return s.sentTo(1);
    };
    expect(seen('ambush-fox-0')).toBe(seen('make-sword-1'));
  });
  test('law 7.5.1: a card drawn by an effect can still be crafted, even if the hand was empty', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'a1');
      craftFor(x, 0, 'tax-1');
    });
    expect(s.asked).toEqual(['0 eyrie.craft']);
    s.answer('use:tax-1:a1');
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.asked).toEqual(['0 eyrie.craft']);
  });
});

describe('the order', () => {
  test('law 7.5.2: columns from left to right, and any order within one', () => {
    const s = daylight((x) => {
      lead(x, 'despot');
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'a1', 4);
      order(x, 'build', 'make-boot-1');
      order(x, 'move', 'make-boot-2', 'make-sword-1', 'make-tea-2');
      order(x, 'recruit', 'make-tea-3');
    });
    expect(s.decision().lawRef).toBe('7.5.2.1');
    s.answer('order:make-tea-3:a1');
    expect(s.decision().lawRef).toBe('7.5.2.2');
    expect(s.decision().prompt).toBe('Decree: move from any clearing (1 bird, 2 fox, 1 rabbit left)');
    // The two fox cards do the same, so there is one of them. The rabbit card can't be done yet.
    expect(new Set(s.options().map((o) => o.split(':')[1]))).toEqual(
      new Set(['vizier-move', 'make-boot-2', 'make-tea-2']),
    );
    s.answer('order:vizier-move:move:a1:b1', 2);
    s.answer('order:make-tea-2:move:b1:a1', 1);
    s.answer('order:make-boot-2:move:a1:b1', 1);
    s.answer('order:make-sword-1:move:a1:b1', 1);
    expect(s.decision().lawRef).toBe('7.5.2.4');
    expect(said(s)).toEqual(
      [
        ['recruit', 'make-tea-3'],
        ['move', null],
        ['move', 'make-tea-2'],
        ['move', 'make-boot-2'],
        ['move', 'make-sword-1'],
      ].map(([column, card]) => ({ type: 'orderCarriedOut', turn: s.state.turn.number, column, card })),
    );
  });
  test('law 7.5.2: every card in it is resolved once, also those that look the same', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      order(x, 'recruit', 'make-boot-2', 'make-sword-1');
    });
    const done = () => summaryOf(s).decree.recruit.map((o) => o.done);
    expect(done()).toEqual([false, false, false]);
    s.answer('order:make-boot-2:a1');
    expect(done()).toEqual([false, true, false]);
    s.answer('order:make-sword-1:a1');
    expect(done()).toEqual([false, true, true]);
    s.answer('order:vizier-recruit:a1');
    expect(done()).toEqual([true, true, true]);
    expect(warriors(s, 'a1')).toBe(3);
  });
  test('the marks are gone after Daylight, and in the next turn', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'a1', 2);
      deal(x, 0, 'make-tea-1', 'make-tea-2', 'make-tea-3', 'make-bag-1', 'make-coins-1');
    }).answer('resolve');
    s.answer('order:vizier-recruit:a1').answer('order:vizier-move:move:a1:b1', 1);
    expect(s.asked).toEqual(['0 eyrie.end']);
    expect(summaryOf(s).decree.move[0]?.done).toBe(true);
    s.answer('end');
    expect(s.asked).toEqual(['0 hand.discard']);
    expect(summaryOf(s).decree.move[0]?.done).toBe(false);
    s.answer('discard', ['make-tea-1']);
    expect(s.state.turn.seat).toBe(1);
    s.answer('end');
    const card = s.state.hands[0]?.[0];
    s.answer(`add:build:${card}`);
    while (s.asked[0] !== '0 eyrie.decree') s.answer(s.options().includes('done') ? 'done' : 'resolve');
    expect(summaryOf(s).decree.recruit[0]?.done).toBe(false);
  });
  test('law 7.7: an empty column is no reason for turmoil', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'a1', 2);
    });
    s.answer('order:vizier-recruit:a1').answer('order:vizier-move:move:a1:b1', 1).answer('end');
    expect(said(s).map((e) => e.type)).toEqual(['orderCarriedOut', 'orderCarriedOut']);
  });
});

describe('Recruit', () => {
  const recruiting = (arrange: (s: GameState) => void, ...cards: string[]) =>
    daylight((x) => {
      lead(x, 'despot');
      order(x, 'recruit', ...cards);
      arrange(x);
    });
  test('law 7.5.2.1: at a roost in a clearing of the card’s suit', () => {
    const s = recruiting((x) => {
      for (const at of ['a1', 'c3', 'c1']) put(x, 0, 'roost', at);
      put(x, 0, 'warrior', 'b2');
    }, 'make-boot-2');
    expect(s.options()).toEqual(['order:make-boot-2:a1', 'order:make-boot-2:c3']);
    expect(s.decision().options[0]).toMatchObject({
      action: 'recruit',
      card: 'make-boot-2',
      subject: { type: 'warrior', seat: 0 },
      to: { at: 'clearing', clearing: 'a1' },
    });
    s.answer('order:make-boot-2:c3');
    expect(warriors(s, 'c3')).toBe(1);
  });
  test('law 7.5.2.1: a bird card works at any roost', () => {
    const s = recruiting((x) => {
      for (const at of ['a1', 'c1', 'c2']) put(x, 0, 'roost', at);
    }, 'armorers-1');
    expect(s.options()).toHaveLength(3);
    expect(doomed(s)).toEqual([]);
  });
  test('law 7.7: impossible without a matching roost, or without warriors', () => {
    const suit = recruiting((x) => put(x, 0, 'roost', 'c1'), 'make-boot-2');
    expect(suit.options()).toEqual(['order:make-boot-2:turmoil']);
    expect(doomed(suit)).toEqual(suit.options());
    expect(reasons(suit)).toEqual(['7.5.2.1 You have no roost in a fox clearing.']);
    const empty = recruiting((x) => {
      put(x, 0, 'roost', 'a1');
      leave(x, 'warrior', 0);
    }, 'make-boot-2');
    expect(doomed(empty)).toEqual(['order:make-boot-2:turmoil']);
    expect(reasons(empty)).toEqual(['7.5.2.1 You have no warriors left to place.']);
  });
  test('law 6.2.2: not where an enemy forbids placing', () => {
    const s = recruiting((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 1, 'keep', 'a1');
    }, 'make-boot-2');
    expect(doomed(s)).toEqual(['order:make-boot-2:turmoil']);
    expect(reasons(s)[0]).toContain('6.2.2');
  });
});

describe('Move', () => {
  const moving = (arrange: (s: GameState) => void, card: string, factions?: FactionId[]) =>
    daylight((x) => {
      lead(x, 'builder');
      put(x, 0, 'roost', 'a1');
      order(x, 'move', card);
      arrange(x);
    }, factions).answer('order:vizier-recruit:a1');
  const by = (options: string[], card: string) => options.filter((o) => o.startsWith(`order:${card}:`));

  test('law 7.5.2.2: out of a clearing of the card’s suit, with at least one warrior', () => {
    const s = moving((x) => put(x, 0, 'warrior', 'c1', 2), 'make-tea-1');
    expect(by(s.options(), 'make-tea-1')).toEqual(
      ['b1', 'b2', 'c2'].map((to) => `order:make-tea-1:move:c1:${to}`),
    );
    const o = s.decision().options.find((x) => x.id === 'order:make-tea-1:move:c1:b1');
    expect(o?.param).toEqual({ type: 'count', min: 1, max: 2 });
    s.answer('order:make-tea-1:move:c1:b1', 2);
    expect(warriors(s, 'b1')).toBe(2);
  });
  test('law 7.5.2.2: the same warriors may go back and forth (FAQ)', () => {
    const s = moving((x) => put(x, 0, 'warrior', 'c1'), 'make-tea-1');
    s.answer('order:make-tea-1:move:c1:c2', 1).answer('order:vizier-move:move:c2:c1', 1);
    expect(warriors(s, 'c1')).toBe(1);
    expect(s.asked).toEqual(['0 eyrie.end']);
  });
  test('law 4.2.1: they must rule one end of it', () => {
    const s = moving((x) => {
      put(x, 0, 'warrior', 'c3');
      put(x, 1, 'warrior', 'c3', 2);
      for (const at of ['b2', 'c2', 'b3']) put(x, 1, 'warrior', at);
    }, 'armorers-1');
    expect(s.options().filter((o) => o.includes('c3'))).toEqual([]);
    const stuck = daylight((x) => {
      lead(x, 'despot');
      put(x, 0, 'warrior', 'c3');
      put(x, 1, 'warrior', 'c3', 2);
      for (const at of ['b2', 'c2', 'b3']) put(x, 1, 'warrior', at);
    });
    expect(doomed(stuck)).toEqual(['order:vizier-move:turmoil']);
    expect(reasons(stuck)).toEqual(['4.2.1 You must rule the clearing you leave or the one you enter.']);
  });
  test('law 7.2.2: a tie is enough to rule, but only with a piece there', () => {
    const s = moving(
      (x) => {
        put(x, 0, 'warrior', 'c1');
        put(x, 1, 'warrior', 'c1');
        put(x, 1, 'warrior', 'c2');
        put(x, 2, 'warrior', 'c2');
      },
      'make-tea-1',
      ['eyrie', 'cats', 'mice'],
    );
    const { ruler } = s.view(0).clearings.find((x) => x.id === 'c1') ?? {};
    expect(ruler).toBe(0);
    expect(
      s
        .view(0)
        .clearings.filter((x) => ['c2', 'b3'].includes(x.id))
        .map((x) => x.ruler),
    ).toEqual([null, null]);
    expect(by(s.options(), 'make-tea-1')).toHaveLength(3);
  });
  test('law 8.2.6: what a move sets off is resolved before the next order', () => {
    const s = daylight(
      (x) => {
        lead(x, 'despot');
        order(x, 'move', 'make-tea-1');
        put(x, 0, 'warrior', 'c1', 2);
        put(x, 1, 'sympathy', 'c2');
        deal(x, 0, 'make-boot-1');
      },
      ['eyrie', 'mice'],
    ).answer('resolve');
    s.answer('order:make-tea-1:move:c1:c2', 1);
    expect(s.asked).toEqual(['0 mice.outrage']);
    s.answer('give:make-boot-1');
    expect(s.asked).toEqual(['0 eyrie.decree']);
  });
});

describe('Battle', () => {
  const battling = (arrange: (s: GameState) => void, card = 'make-boot-2', factions?: FactionId[]) =>
    daylight((x) => {
      lead(x, 'builder');
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'a1');
      order(x, 'battle', card);
      arrange(x);
    }, factions)
      .answer('order:vizier-recruit:a1')
      .answer('order:vizier-move:move:a1:b1', 1);

  test('law 7.5.2.3: an enemy in a clearing of the card’s suit, which has to be there', () => {
    const s = battling((x) => {
      for (const at of ['c3', 'c1']) {
        put(x, 0, 'warrior', at);
        put(x, 1, 'warrior', at);
      }
    });
    expect(s.options()).toEqual(['order:make-boot-2:battle:c3:1']);
    const none = battling((x) => put(x, 1, 'warrior', 'c3'));
    expect(doomed(none)).toEqual(['order:make-boot-2:turmoil']);
    expect(reasons(none)).toEqual(['7.5.2.3 You have no warriors in a fox clearing with an enemy.']);
  });
  test('the column being resolved stays the same until its last battle is over', () => {
    const s = battling((x) => {
      put(x, 0, 'warrior', 'c3', 3);
      put(x, 1, 'warrior', 'c3', 2);
      deal(x, 1, 'make-hammer-1');
      order(x, 'build', 'make-sword-1');
      loadDice(x, 2, 0);
    });
    expect(summaryOf(s).current).toBe('battle');
    s.answer('order:make-boot-2:battle:c3:1');
    expect(s.asked).toEqual(['1 battle.ambush']);
    expect(summaryOf(s, 1).current).toBe('battle');
    s.answer('decline');
    expect(s.asked).toEqual(['0 eyrie.decree']);
    expect(summaryOf(s).current).toBe('build');
  });
  test('law 7.5.2: effects on the other side are resolved before the next order is asked', () => {
    const s = battling((x) => {
      put(x, 0, 'warrior', 'c3', 3);
      put(x, 1, 'warrior', 'c3', 2);
      put(x, 1, 'keep', 'c1');
      deal(x, 1, 'make-hammer-1');
      order(x, 'battle', 'make-sword-1');
      loadDice(x, 2, 0);
    });
    s.answer('order:make-boot-2:battle:c3:1').answer('decline');
    expect(s.asked).toEqual(['1 cats.hospitals']);
    expect(said(s).map((e) => e.type)).not.toContain('turmoil');
    s.answer('decline');
    // Now nobody is left to fight.
    expect(s.asked).toEqual(['0 eyrie.decree']);
    expect(doomed(s)).toEqual(['order:make-sword-1:turmoil']);
  });
});

describe('Build', () => {
  test('law 7.5.2.4: with every roost on the map, each clearing says that', () => {
    const s = eyrieIn('daylight', (x) => {
      lead(x, 'despot');
      put(x, 0, 'warrior', 'a1', 3);
      leave(x, 'roost', 0);
    });
    s.answer('order:vizier-move:move:a1:a2', 1);
    const builds = (s.decision().refused ?? []).filter((r) => r.action === 'build');
    expect(new Set(builds.map((r) => r.reason))).toEqual(new Set(['All your roosts are on the map.']));
    expect(builds.map((r) => r.at)).toContain('a1');
  });
  test('law 7.5.2.4: in a matching clearing they rule, with an open slot and no roost', () => {
    const s = eyrieIn('daylight', (x) => {
      lead(x, 'despot');
      put(x, 0, 'warrior', 'a2');
      order(x, 'build', 'make-tea-1');
      for (const at of ['a1', 'c3', 'c1', 'b3']) put(x, 0, 'warrior', at, 2);
      put(x, 0, 'roost', 'a1'); // already there
      put(x, 1, 'warrior', 'b3', 3); // not ruled
    });
    s.answer('order:vizier-move:move:a2:a1', 1);
    // The vizier may go anywhere, the mouse card only to c1.
    expect(s.options().toSorted()).toEqual([
      'order:make-tea-1:c1',
      'order:vizier-build:c1',
      'order:vizier-build:c3',
    ]);
    s.answer('order:vizier-build:c3').answer('order:make-tea-1:c1');
    expect(roosts(s).toSorted()).toEqual(['a1', 'c1', 'c3']);
    expect(s.asked).toEqual(['0 eyrie.end']);
  });
  test('law 7.7: every way in which it can be impossible', () => {
    const because = (arrange: (s: GameState) => void) => {
      const s = eyrieIn('daylight', (x) => {
        lead(x, 'despot');
        put(x, 0, 'warrior', 'a1', 5);
        put(x, 0, 'warrior', 'c2');
        order(x, 'build', 'make-boot-2');
        arrange(x);
      });
      s.answer('order:vizier-move:move:c2:c1', 1);
      expect(doomed(s)).toContain('order:make-boot-2:turmoil');
      return reasons(s).at(-1);
    };
    expect(because((x) => leave(x, 'roost', 0))).toBe('7.5.2.4 All your roosts are on the map.');
    expect(because((x) => put(x, 1, 'warrior', 'a1', 6))).toBe("7.5.2.4 You don't rule a fox clearing.");
    expect(because((x) => put(x, 0, 'roost', 'a1'))).toBe(
      '7.5.2.4 There is a roost in every matching clearing you rule.',
    );
    expect(because((x) => put(x, 1, 'workshop', 'a1', 2))).toBe(
      '2.2.3 No matching clearing that you rule has room for a new roost.',
    );
    expect(because((x) => put(x, 1, 'keep', 'a1'))).toBe(
      '2.2.3 No matching clearing that you rule has room for a new roost.',
    );
  });
  test('a battle just before it counts for who rules', () => {
    const s = daylight((x) => {
      lead(x, 'commander');
      put(x, 0, 'warrior', 'a1', 3);
      put(x, 1, 'warrior', 'a1', 3);
      order(x, 'build', 'make-boot-2');
      loadDice(x, 0, 0);
    });
    s.answer('order:vizier-move:move:a1:b1', 1);
    expect(s.view(0).clearings.find((x) => x.id === 'a1')?.ruler).toBe(1);
    s.answer('order:vizier-battle:battle:a1:1');
    expect(s.options()).toEqual(['order:make-boot-2:a1']);
  });
});

describe('impossible cards among possible ones', () => {
  test('law 7.5.2: may be chosen with a warning, while a card that can be done never leads to turmoil', () => {
    const s = daylight((x) => {
      lead(x, 'builder');
      put(x, 0, 'roost', 'a1');
      order(x, 'recruit', 'make-tea-1');
    });
    expect(s.options()).toEqual(['order:vizier-recruit:a1', 'order:make-tea-1:turmoil']);
    expect(doomed(s)).toEqual(['order:make-tea-1:turmoil']);
    s.answer('order:make-tea-1:turmoil');
    expect(said(s)[0]).toEqual({ type: 'turmoil', column: 'recruit', card: 'make-tea-1' });
    expect(s.asked).toEqual(['0 eyrie.turmoil']);
    expect(warriors(s, 'a1')).toBe(0);
  });
  test('law 7.5.2: the order of the cards can make one of them impossible', () => {
    const s = daylight((x) => {
      lead(x, 'despot');
      put(x, 0, 'warrior', 'a1');
      order(x, 'move', 'make-boot-2');
    });
    expect(doomed(s)).toEqual([]);
    s.answer('order:vizier-move:move:a1:b1', 1);
    expect(doomed(s)).toEqual(['order:make-boot-2:turmoil']);
  });
});

describe('shared actions', () => {
  test('law 3.3.4 and 1.4.2: also between and after the orders, but not once in turmoil', () => {
    const start = () =>
      daylight((x) => {
        lead(x, 'despot');
        put(x, 0, 'warrior', 'a1', 3);
        craftFor(x, 0, 'spies-1');
        x.available.push('dominance-fox');
        x.deck = x.deck.filter((c) => c !== 'dominance-fox');
        deal(x, 0, 'make-boot-2', 'make-sword-1');
      }).answer('resolve');
    const s = start();
    s.answer('use:spies-1:1');
    expect(s.asked).toEqual(['0 eyrie.decree']);
    s.answer('order:vizier-move:move:a1:b1', 1).answer('order:vizier-build:a1');
    expect(s.asked).toEqual(['0 eyrie.end']);
    s.answer('dominance:take:dominance-fox:make-boot-2');
    expect(s.state.hands[0]).toContain('dominance-fox');
    s.answer('end');
    expect(s.state.turn.seat).toBe(1);

    const lost = daylight((x) => {
      craftFor(x, 0, 'spies-1');
    }).answer('resolve');
    lost.answer('order:vizier-recruit:turmoil');
    expect(lost.options().every((o) => o.startsWith('leader:'))).toBe(true);
  });
  test('an effect can still save them from turmoil', () => {
    const s = daylight((x) => {
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'warrior', 'b2', 2);
      leave(x, 'warrior', 0);
      craftFor(x, 0, 'tax-1');
    }).answer('resolve');
    expect(doomed(s)).toEqual(['order:vizier-recruit:turmoil']);
    s.answer('use:tax-1:b2');
    expect(s.options()).toEqual(['order:vizier-recruit:a1']);
  });
  test('law 3.3.1: ten points reached in the last order are enough for dominance', () => {
    const s = daylight(
      (x) => {
        lead(x, 'commander');
        setScore(x, 9);
        put(x, 0, 'warrior', 'a1', 3);
        put(x, 1, 'workshop', 'a1');
        loadDice(x, 0, 0);
        deal(x, 0, 'dominance-fox');
      },
      ['eyrie', 'cats', 'mice'],
    ).answer('resolve');
    s.answer('order:vizier-move:move:a1:b1', 1).answer('order:vizier-battle:battle:a1:1');
    expect(s.asked).toEqual(['0 eyrie.end']);
    s.answer('dominance:activate:dominance-fox');
    expect(s.state.seats[0]?.victory).toMatchObject({ type: 'dominance' });
  });
});
