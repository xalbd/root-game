import { describe, expect, test } from 'vitest';
import type { Ctx, GameState, Victory } from '../src/index.ts';
import { discard, drawInto, score } from '../src/kit.ts';
import { coalitionPartners, dominanceOptions, meetsGoal, takeDominance } from '../src/rules/dominance.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { craftFor, deal, pull, put, Scene, sceneRules } from './scene.ts';
import { stubGame } from './stubs/index.ts';

const choose =
  (id: string, seat = 0) =>
  (c: Ctx) => {
    const o = dominanceOptions(c, seat).find((x) => x.id === id);
    if (!o) throw new Error(`${id} is not offered`);
    takeDominance(c, seat, o);
  };
const ids = (s: Scene, seat = 0) => dominanceOptions(s.g, seat).map((o) => o.id);
const setScore = (s: GameState, ...points: number[]) =>
  points.forEach((n, seat) => {
    const st = s.seats[seat];
    if (st) st.score = n;
  });
const goal = (s: GameState, seat: number, victory: Victory) => {
  const st = s.seats[seat];
  if (st) st.victory = victory;
};

describe('activating', () => {
  test('law 3.3.1: it takes ten points, replaces scoring, and cannot be done again', () => {
    const s = new Scene(
      ['cats', 'birds', 'mice'],
      (x) => {
        setScore(x, 10, 9);
        deal(x, 0, 'dominance-fox', 'dominance-bird');
        deal(x, 1, 'dominance-mouse');
      },
      (c) => {
        expect(dominanceOptions(c, 1)).toEqual([]);
        choose('dominance:activate:dominance-fox')(c);
        score(c, [{ seat: 0, points: 30, reason: 'too late' }]);
      },
    );
    expect(s.state.winners).toEqual([]);
    expect(s.state.seats[0]).toMatchObject({
      score: 10,
      play: ['dominance-fox'],
      victory: { type: 'dominance', card: 'dominance-fox', suit: 'fox' },
    });
    expect(ids(s)).toEqual([]);
  });
  test('law 5.1.3: with two players there are no dominance cards', () => {
    const cards = (n: 2 | 3) => stubGame(['cats', 'birds', 'mice'].slice(0, n) as 'cats'[]);
    const count = (x: GameState) =>
      [...x.deck, ...x.hands.flat()].filter((c) => c.startsWith('dominance')).length;
    expect([count(cards(2)), count(cards(3))]).toEqual([0, 4]);
  });
});

describe('winning', () => {
  const turnOf = (suit: 'fox' | 'bird', held: string[], phase: 'begin' | 'main' = 'begin') =>
    new Scene(['cats', 'birds', 'mice'], (x) => {
      goal(x, 0, { type: 'dominance', card: `dominance-${suit}`, suit });
      for (const at of held) put(x, 0, 'warrior', at);
      x.stack = [{ id: 0, kind: 'turn', step: phase, data: startOfGame }];
    });
  test('law 3.3.1.1: three clearings of the suit, at the start of Birdsong and only then', () => {
    expect(turnOf('fox', ['a1', 'b2', 'c3']).state.winners).toEqual([0]);
    expect(turnOf('fox', ['a1', 'b2', 'c1']).state.winners).toEqual([]);
    expect(turnOf('fox', ['a1', 'b2', 'c3'], 'main').state.winners).toEqual([]);
  });
  test('law 3.3.1.2: two opposite corners for birds', () => {
    expect(turnOf('bird', ['a1', 'c3']).state.winners).toEqual([0]);
    expect(turnOf('bird', ['a1', 'c1', 'b2']).state.winners).toEqual([]);
  });
  test('a goal in points is no goal on the map', () => {
    const s = new Scene(['cats', 'birds'], (x) => {
      for (const at of ['a1', 'b2', 'c3']) put(x, 0, 'warrior', at);
    });
    expect(meetsGoal(s.g, 0)).toBe(false);
  });
});

describe('available cards', () => {
  test('law 3.3.3: from anywhere, a dominance card goes beside the map instead of to the discard pile', () => {
    const s = new Scene(
      ['cats', 'birds', 'mice'],
      (x) => {
        deal(x, 0, 'dominance-fox');
        craftFor(x, 1, 'dominance-mouse');
        x.seats[2]?.piles.supporters?.push(...pull(x, ['dominance-rabbit']));
        x.deck.push(...pull(x, ['dominance-bird']));
      },
      (c) => {
        discard(c, 0, 'dominance-fox');
        discard(c, 1, 'dominance-mouse', { zone: 'play', seat: 1 });
        discard(c, 2, 'dominance-rabbit', { zone: 'pile', seat: 2, pile: 'supporters' });
        drawInto(c, { zone: 'discard' });
      },
    );
    expect(s.state.available.toSorted()).toEqual([
      'dominance-bird',
      'dominance-fox',
      'dominance-mouse',
      'dominance-rabbit',
    ]);
    expect(s.state.discard).toEqual([]);
    expect(s.view(null).available).toHaveLength(4);
  });
  test('law 3.3.3: a new deck never holds one, even if it was the last card to be discarded', () => {
    const s = new Scene(
      ['cats', 'birds', 'mice'],
      (x) => {
        x.deck = ['make-tea-1'];
        x.discard = ['make-sword-1'];
        x.hands[0] = ['dominance-fox'];
      },
      (c) => {
        discard(c, 0, 'dominance-fox');
        drawInto(c, { zone: 'hand', seat: 0 });
      },
    );
    expect([s.state.deck, s.state.available]).toEqual([['make-sword-1'], ['dominance-fox']]);
  });
  test('law 3.3.4: take one by spending a matching card, and only a bird for the bird one', () => {
    const start = (run: (c: Ctx) => void = () => {}) =>
      new Scene(
        ['cats', 'birds', 'mice'],
        (x) => {
          x.available = pull(x, ['dominance-fox', 'dominance-bird']);
          deal(x, 0, 'make-sword-1', 'make-tea-1', 'dominance-mouse', 'armorers-1');
        },
        run,
      );
    expect(ids(start())).toEqual([
      'dominance:take:dominance-fox:make-sword-1',
      'dominance:take:dominance-fox:armorers-1',
      'dominance:take:dominance-bird:armorers-1',
    ]);
    const s = start(choose('dominance:take:dominance-fox:make-sword-1'));
    expect(s.state.hands[0]).toContain('dominance-fox');
    expect([s.state.available, s.state.discard]).toEqual([['dominance-bird'], ['make-sword-1']]);
  });
});

describe('law 9.2.8: coalitions', () => {
  const table = (points: number[], run: (c: Ctx) => void = () => {}, hand = ['dominance-fox']) =>
    new Scene(
      ['rogue', 'cats', 'birds', 'mice'],
      (x) => {
        setScore(x, ...points);
        deal(x, 0, ...hand);
        const [rogue] = x.seats;
        if (rogue) rogue.own = { relations: { 1: 'hostile' } };
      },
      run,
    );
  test('the partner has the fewest points, and he chooses in a tie', () => {
    expect(coalitionPartners(table([10, 3, 5, 9]).g, 0)).toEqual([1]);
    expect(ids(table([10, 3, 3, 9]))).toEqual([
      'dominance:activate:dominance-fox:1',
      'dominance:activate:dominance-fox:2',
    ]);
    expect(ids(table([9, 3, 3, 9]))).toEqual([]);
  });
  test('it takes four players', () => {
    const s = new Scene(['rogue', 'cats', 'birds'], (x) => {
      setScore(x, 10);
      deal(x, 0, 'dominance-fox');
    });
    expect(ids(s)).toEqual([]);
  });
  test('law 9.2.9.3.4: the partner is no longer hostile, and both win together', () => {
    const s = table([12, 3, 5, 9], (c) => {
      choose('dominance:activate:dominance-fox:1')(c);
      expect(c.s.seats[0]?.own).toEqual({ relations: { 1: 'neutral' } });
      score(c, [{ seat: 1, points: 27, reason: 'test' }]);
    });
    expect(s.state.winners).toEqual([1, 0]);
    expect(s.state.pending).toEqual([]);
  });
  test('it is no goal on the map', () => {
    const s = table([12, 3, 5, 9], choose('dominance:activate:dominance-fox:1'));
    expect(meetsGoal({ s: s.state, rules: sceneRules }, 0)).toBe(false);
  });
});
