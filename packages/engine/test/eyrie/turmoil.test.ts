import { describe, expect, test } from 'vitest';
import type { GameState } from '../../src/index.ts';
import { craftFor, put } from '../scene.ts';
import {
  doomed,
  eyrieIn,
  lead,
  leave,
  order,
  pointsScored,
  reasons,
  said,
  setScore,
  summaryOf,
  warriors,
} from './table.ts';

/** Without roosts on the map, the Builder's first vizier can't be obeyed. */
const falling = (arrange: (s: GameState) => void = () => {}, factions = ['eyrie', 'cats']) =>
  eyrieIn(
    'daylight',
    (x) => {
      setScore(x, 20);
      arrange(x);
    },
    factions,
  ).answer('order:vizier-recruit:turmoil');

describe('turmoil', () => {
  test('law 7.7.1: a point for every bird card, viziers included, whatever its column', () => {
    const s = falling((x) => {
      order(x, 'build', 'armorers-1', 'make-tea-1');
      order(x, 'battle', 'sappers-1');
    });
    expect(pointsScored(s)).toEqual(['-4 turmoil']);
  });
  test('everyone sees which column they are at', () => {
    // The Builder's first vizier is there.
    expect(summaryOf(eyrieIn('daylight', () => {})).current).toBe('recruit');
    expect(summaryOf(eyrieIn('birdsong', () => {})).current).toBeNull();
  });
  test('the cost is known before', () => {
    const costWith = (score: number) =>
      summaryOf(
        eyrieIn('daylight', (x) => {
          order(x, 'build', 'armorers-1', 'make-tea-1');
          Object.assign(x.seats[0] ?? {}, { score });
        }),
      ).turmoilCost;
    expect(costWith(10)).toBe(3);
    // Nobody loses more than they have.
    expect(costWith(2)).toBe(2);
  });
  test('the question doesn’t ask for what is impossible', () => {
    expect(eyrieIn('daylight', () => {}).decision().prompt).toBe(
      "Decree: you can't recruit at a roost in any clearing, so you fall into turmoil",
    );
  });
  test('law 7.7.1: the score stops at zero', () => {
    const s = falling((x) => setScore(x, 1));
    expect(s.state.seats[0]?.score).toBe(0);
    expect(pointsScored(s)).toEqual(['-1 turmoil']);
  });
  test('law 7.7.2: all cards are discarded, except the viziers', () => {
    const s = falling((x) => {
      order(x, 'recruit', 'make-tea-1');
      order(x, 'build', 'armorers-1');
    });
    expect(s.state.discard).toEqual(['make-tea-1', 'armorers-1']);
    s.answer('leader:despot');
    expect(summaryOf(s).decree).toMatchObject({
      recruit: [],
      move: [{ card: null, suit: 'bird', done: false }],
      battle: [],
      build: [{ card: null, suit: 'bird', done: false }],
    });
  });
  test('law 3.3.3: a dominance card from the Decree becomes available', () => {
    const s = falling((x) => order(x, 'move', 'dominance-fox', 'make-tea-1'), ['eyrie', 'cats', 'mice']);
    expect(s.state.available).toEqual(['dominance-fox']);
    expect(s.state.discard).toEqual(['make-tea-1']);
  });
  test('law 7.7.3: the leader is deposed, and they choose another that is face up', () => {
    const s = falling((x) => lead(x, 'builder', ['despot']));
    expect(s.asked).toEqual(['0 eyrie.turmoil']);
    expect(summaryOf(s)).toMatchObject({ leader: null, leadersLeft: ['charismatic', 'commander'] });
    expect(s.options()).toEqual(['leader:charismatic', 'leader:commander']);
    expect(s.decision().prompt).toBe('Turmoil! You lost 2 points. Choose a new leader');
    s.answer('leader:commander');
    expect(summaryOf(s)).toMatchObject({ leader: 'commander', leadersLeft: ['charismatic'] });
  });
  test('law 7.7.3.1: a new clutch once none is left, with the one just deposed', () => {
    const s = falling((x) => lead(x, 'builder', ['despot', 'commander', 'charismatic']));
    expect(said(s).map((e) => e.type)).toEqual(['turmoil', 'leaderDeposed', 'newClutch']);
    expect(s.options()).toHaveLength(4);
    s.answer('leader:builder');
    expect(summaryOf(s).leadersLeft).toEqual(['charismatic', 'commander', 'despot']);
  });
  test('law 7.7: points, cards and leader in that order', () => {
    const s = falling((x) => order(x, 'move', 'make-tea-1'));
    expect(s.order('scored', 'cardMoved', 'faction')).toEqual([
      'faction', // which card failed
      'scored',
      'cardMoved',
      'faction', // deposed
    ]);
  });
  test('law 7.7.4: Daylight ends at once, without its last effects, and Evening is complete', () => {
    const s = eyrieIn('daylight', (x) => {
      craftFor(x, 0, 'spies-1', 'shoes-1');
      put(x, 0, 'warrior', 'a1', 2);
      setScore(x, 20);
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'roost', 'c1');
      leave(x, 'warrior', 0);
    }).answer('resolve');
    s.answer('order:vizier-recruit:turmoil').answer('leader:despot');
    // The first thing asked is an effect for the start of Evening.
    expect(s.state.turn.phase).toBe('evening');
    expect(s.asked).toEqual(['0 turn.effect']);
    s.answer('continue');
    expect(pointsScored(s)).toEqual(['-2 turmoil', '1 roosts']);
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.state.turn.seat).toBe(1);
  });
  test('law 7.8.2: the Charismatic place their last warrior, and then there is turmoil (FAQ)', () => {
    const s = eyrieIn('daylight', (x) => {
      lead(x, 'charismatic');
      put(x, 0, 'roost', 'a1');
      put(x, 0, 'roost', 'c1');
      leave(x, 'warrior', 1);
    });
    // Nothing at all isn't allowed (1.5.4).
    expect(s.options()).toEqual(['order:vizier-recruit:a1', 'order:vizier-recruit:c1']);
    expect(doomed(s)).toEqual(s.options());
    expect(reasons(s)).toEqual(['7.8.2 You must place two warriors, but have only one left.']);
    s.answer('order:vizier-recruit:c1');
    expect(warriors(s, 'c1')).toBe(1);
    expect(said(s)[0]).toEqual({ type: 'turmoil', column: 'recruit', card: null });
    expect(s.asked).toEqual(['0 eyrie.turmoil']);
  });
  test('a player with a dominance card in play has no points to lose', () => {
    const s = falling((x) => {
      const st = x.seats[0];
      if (st) st.victory = { type: 'dominance', card: 'dominance-fox', suit: 'fox' };
    });
    expect(s.find('scored')).toEqual([]);
    expect(s.decision().prompt).toBe('Turmoil! Choose a new leader');
    expect(s.asked).toEqual(['0 eyrie.turmoil']);
  });
});
