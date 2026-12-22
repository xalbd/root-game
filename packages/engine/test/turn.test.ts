import { describe, expect, test } from 'vitest';
import type { GameState, Phase } from '../src/index.ts';
import { drawAndDiscard, score } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { craftFor, deal, pull, put, Scene } from './scene.ts';

/** Runs whole turns, from the start of this one. */
const playing = (factions: ('cats' | 'birds' | 'mice')[], arrange: (s: GameState) => void) =>
  new Scene(factions, (s) => {
    arrange(s);
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: startOfGame }];
  });
const now = (s: Scene): [number, Phase] => [s.state.turn.seat, s.state.turn.phase];

describe('crafted effects in a turn', () => {
  test('law 1.4.1: what happens at the start of a phase comes before anything else in it', () => {
    const start = () =>
      playing(['cats', 'birds'], (x) => {
        craftFor(x, 0, 'bank-1', 'robbery-1');
        deal(x, 1, 'make-tea-1', 'make-tea-2');
      });
    const s = start();
    expect(s.asked).toEqual(['0 turn.effect']);
    expect(s.options()).toEqual(['use:bank-1:1', 'use:robbery-1:1', 'continue']);
    s.answer('use:bank-1:1');
    expect(s.options()).toEqual(['use:robbery-1:1', 'continue']);

    const late = start().answer('use:robbery-1:1');
    expect(late.options()).not.toContain('use:bank-1:1');
    expect(now(late)).toEqual([0, 'daylight']);
  });
  test('an effect in the evening works once per turn, and again in the next one', () => {
    const s = playing(['cats', 'mice'], (x) => {
      put(x, 0, 'warrior', 'a1', 3);
      craftFor(x, 0, 'shoes-1');
    });
    s.answer('end');
    expect(s.asked).toEqual(['0 turn.effect']);
    s.answer('use:shoes-1:move:a1:b1', 2);
    expect(s.find('piecesMoved')).toHaveLength(1);
    expect(s.state.turn.seat).toBe(1);
    s.answer('done').answer('done').answer('end');
    expect(s.options()).toContain('use:shoes-1:move:b1:a1');
  });
  test('without anything to use, nobody is asked', () => {
    const s = playing(['cats', 'birds'], () => {});
    expect(s.asked).toEqual(['0 cats.action']);
  });
  test('effects for any time in Daylight are in the faction’s own menu, once', () => {
    const s = playing(['cats', 'birds'], (x) => {
      put(x, 0, 'warrior', 'a1', 2);
      craftFor(x, 0, 'tax-1', 'spies-1');
    });
    expect(s.asked).toEqual(['0 cats.action']);
    s.answer('use:tax-1:a1');
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.options().filter((o) => o.startsWith('use:'))).toEqual(['use:spies-1:1']);
  });
});

describe('phases', () => {
  test('law 7.7.4: turmoil ends Daylight at once', () => {
    const s = playing(['birds', 'cats'], (x) => {
      put(x, 0, 'roost', 'a1');
      x.seats[0]?.piles.decree?.push(...pull(x, ['make-tea-1', 'armorers-1']));
      deal(x, 0, 'make-tea-2');
      const st = x.seats[0];
      if (st) st.score = 5;
    });
    s.answer('add:make-tea-2');
    // Nobody has anywhere to go: there are no warriors at all.
    const phases = s.find('phaseStarted').map((e) => `${e.seat} ${e.phase}`);
    expect(phases).toEqual(['0 birdsong', '0 daylight', '0 evening', '1 birdsong', '1 daylight']);
    expect(s.state.seats[0]).toMatchObject({ own: { collapses: 1 }, piles: { decree: [] } });
    expect(s.find('scored').map((e) => e.points)).toEqual([-1, 1]);
  });
  test('law 5.1.7: factions set up in the order of their letters, whoever plays first', () => {
    const s = new Scene(['mice', 'birds', 'cats'], (x) => {
      x.stack = [
        { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
        { id: 1, kind: 'setup', step: 'next', data: 0 },
      ];
      x.nextFrameId = 2;
    });
    expect(s.asked).toEqual(['2 cats.keep']);
    s.answer('a1');
    expect(s.state.seats.map((p) => p.home)).toEqual([null, 'a3', 'a1']);
    expect(s.state.seats[0]?.piles.supporters).toHaveLength(3);
    expect(now(s)).toEqual([0, 'birdsong']);
  });
  test('law 6.6: draw, then discard down to five cards of your choice', () => {
    const cards = ['make-tea-1', 'make-tea-2', 'make-tea-3', 'make-bag-1', 'make-boot-1'];
    const s = new Scene(
      ['cats', 'birds'],
      (x) => deal(x, 0, ...cards),
      (c) => drawAndDiscard(c, 0, 2, '6.6'),
    );
    expect(s.asked).toEqual(['0 hand.discard']);
    expect(s.decision().options[0]?.param).toMatchObject({ type: 'subset', size: 2 });
    s.answer('discard', ['make-tea-1', 'make-bag-1']);
    expect(s.state.hands[0]).toHaveLength(5);
    expect(s.state.discard).toEqual(['make-tea-1', 'make-bag-1']);
  });
  test('law 3.1: a win in the middle of an effect stops everything', () => {
    const s = new Scene(
      ['cats', 'birds'],
      () => {},
      (c) => {
        drawAndDiscard(c, 0, 1, '6.6');
        score(c, [{ seat: 1, points: 40, reason: 'test' }]);
        score(c, [{ seat: 0, points: 40, reason: 'too late' }]);
      },
    );
    expect(s.state).toMatchObject({ winners: [1], stack: [], pending: [] });
    expect(s.find('scored')).toHaveLength(1);
  });
  test('law 3.2: a score never drops below zero', () => {
    const s = new Scene(
      ['cats', 'birds'],
      () => {},
      (c) => score(c, [{ seat: 0, points: -3, reason: 'test' }]),
    );
    expect(s.state.seats[0]?.score).toBe(0);
  });
});
