import { describe, expect, test } from 'vitest';
import type { ClearingId, FactionId } from '../../src/index.ts';
import { startBattle } from '../../src/kit.ts';
import { movePieces, removePieces } from '../../src/rules/pieces.ts';
import { autumnWorld, deal, loadDice, put, Scene } from '../scene.ts';
import { acts, type Pieces, phase, type Situation } from './table.ts';

const BOT = 'clockwork-alliance';
const alliance = (name: 'birdsong' | 'daylight' | 'evening', x: Omit<Situation, 'bot'>) =>
  phase(name, { bot: BOT, ...x });
const [FOX, BIRD] = ['tax-collector-fox-1', 'armorers-bird-1'];
const spots = (...at: ClearingId[]) => Object.fromEntries(at.map((x) => [x, 1]));

describe('rootbotics 6: Automated Alliance', () => {
  test('6.4.3: revolts where the most enemies are, and then feels no pity', () => {
    const s = alliance('birdsong', {
      pieces: [{ sympathy: spots('c1', 'c6') }, { warrior: { c1: 1, c6: 3 } }],
      deck: [FOX],
    });
    expect(acts(s)).toEqual(['reveal', 'place:base-fox:c6']);
    expect(s.state.board.c6).toMatchObject({ warriors: {}, buildings: [{ name: 'base-fox' }] });
  });
  test('6.4.4: Public Pity twice up to four sympathy, then once', () => {
    const spread = (...at: ClearingId[]) =>
      acts(alliance('birdsong', { pieces: [{ sympathy: spots(...at) }], deck: [BIRD] })).length - 1;
    expect(spread()).toBe(2);
    expect(spread('c1', 'c2', 'c3', 'c4')).toBe(2);
    expect(spread('c1', 'c2', 'c3', 'c4', 'c5')).toBe(1);
  });
  test('6.5.1, 6.2.5: next to sympathy, away from warriors, and Martial Law takes a point', () => {
    const daylight = (warriors: Pieces[string], traits: string[] = []) => {
      const s = alliance('daylight', {
        pieces: [{ sympathy: spots('c5', 'c2', 'c3', 'c4') }, { warrior: warriors }],
        order: FOX,
        choice: { traits },
      });
      const [act] = acts(s);
      return [act, s.state.seats[0]?.score];
    };
    // Both Fox 1 and the others are beside sympathy.
    const [place, points] = daylight({ c1: 1 });
    expect(place).not.toBe('place:sympathy:c1');
    expect(points).toBe(2);
    const crowd = { c1: 3, c6: 3, c8: 3, c10: 3 };
    expect(daylight(crowd)[1]).toBe(1);
    expect(daylight(crowd, ['steadfast'])[1]).toBe(2);
  });
  test('6.5.1.II: five points once there is no sympathy left', () => {
    const all = spots('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10');
    const s = alliance('daylight', { pieces: [{ sympathy: all }], order: FOX });
    expect(acts(s)).toEqual(['spread:nowhere']);
    expect(s.state.seats[0]?.score).toBe(5);
  });
  test('6.5.2: a surprise revolt with a bird', () => {
    const s = alliance('daylight', {
      pieces: [{ sympathy: spots('c1', 'c5') }, { warrior: { c5: 2 } }],
      order: BIRD,
    });
    expect(acts(s)[1]).toBe('place:base-mouse:c5');
  });
  test('6.6: organizes with three warriors, the hard ones with two, and recruits at each base', () => {
    const evening = (level: 'default' | 'challenging' | 'easy', count: number) => {
      const s = alliance('evening', {
        pieces: [{ 'base-fox': { c1: 1 }, warrior: { c1: count }, sympathy: { c1: 1 } }],
        order: FOX,
        choice: { level },
      });
      return acts(s).map((x) => x.split(':')[0]);
    };
    expect(evening('default', 3)).toEqual(['organize', 'place', 'place']);
    expect(evening('default', 2)).toEqual(['place']);
    expect(evening('challenging', 2)).toEqual(['organize', 'place', 'place']);
    expect(evening('easy', 3)).toEqual(['place']);
  });
  test('Wildfire: sympathy at the end of Evening, without points', () => {
    const s = alliance('evening', {
      pieces: [{ sympathy: spots('c1', 'c2', 'c3') }],
      order: FOX,
      choice: { traits: ['wildfire'] },
    });
    expect(acts(s)).toHaveLength(1);
    expect(s.state.seats[0]?.score).toBe(0);
  });

  /** Somebody against the Alliance. */
  const against = (
    other: FactionId,
    [own, theirs]: [Pieces, Pieces],
    run: ConstructorParameters<typeof Scene>[2],
    { hand = [], traits = [] }: { hand?: string[]; traits?: string[] } = {},
  ) =>
    new Scene(
      [other, BOT],
      (s) => {
        s.setup.clockwork = { [BOT]: { level: 'default', traits } };
        for (const [seat, pieces] of [theirs, own].entries())
          for (const [name, places] of Object.entries(pieces))
            for (const [at, count] of Object.entries(places ?? {})) put(s, seat, name, at, count);
        deal(s, 0, ...hand);
        loadDice(s, 0, 0);
      },
      run,
      autumnWorld,
    );
  const enter: ConstructorParameters<typeof Scene>[2] = (c) =>
    movePieces(c, {
      actor: 0,
      from: { at: 'clearing', clearing: 'c5' },
      to: { at: 'clearing', clearing: 'c1' },
      pieces: [{ seat: 0, kind: 'warrior', count: 1 }],
    });
  const moving: [Pieces, Pieces] = [{ sympathy: { c1: 1 } }, { warrior: { c5: 1 } }];
  test('6.2.3: people discard a card for Outrage, or give a point', () => {
    const paid = against('eyrie', moving, enter, { hand: [FOX] });
    expect(paid.asked).toEqual([`0 ${BOT}.outrage`]);
    paid.answer(paid.options()[0] as string);
    expect(paid.state.discard).toEqual([FOX]);
    expect(paid.state.seats[1]?.score).toBe(0);
    const poor = against('eyrie', moving, enter);
    expect(poor.state.seats[1]?.score).toBe(1);
  });
  test('6.2.3: other bots owe nothing', () => {
    const s = against('clockwork-eyrie', moving, enter);
    expect(s.state.seats[1]?.score).toBe(0);
  });
  test('6.2.4: a lost base takes the sympathy of its suit along, for no points', () => {
    const s = against('eyrie', [{ 'base-fox': { c1: 1 }, sympathy: spots('c6', 'c5') }, {}], (c) =>
      removePieces(c, 'effect', [{ seat: 1, kind: 'building', name: 'base-fox', count: 1, at: 'c1', by: 0 }]),
    );
    expect(s.state.board.c6?.tokens).toEqual([]);
    expect(s.state.board.c5?.tokens).toHaveLength(1);
    expect(s.state.seats.map((x) => x.score)).toEqual([1, 0]);
  });
  test('6.2.2: an extra hit as defender with a warrior, and Informants for lone sympathy', () => {
    const battle = (own: Pieces, traits: string[] = []) => {
      const s = against('eyrie', [own, { warrior: { c1: 3 } }], (c) => startBattle(c, 0, 1, 'c1'), {
        traits,
      });
      return 3 - (s.state.board.c1?.warriors[0] ?? 0);
    };
    expect(battle({ warrior: { c1: 1 } })).toBe(1);
    expect(battle({ sympathy: { c1: 1 } })).toBe(0);
    expect(battle({ sympathy: { c1: 1 } }, ['informants'])).toBe(1);
  });
  test('Popularity: no points for sympathy', () => {
    const score = (traits: string[]) =>
      against(
        'eyrie',
        [{ sympathy: { c1: 1 } }, {}],
        (c) =>
          removePieces(c, 'effect', [
            { seat: 1, kind: 'token', name: 'sympathy', count: 1, at: 'c1', by: 0 },
          ]),
        { traits },
      ).state.seats[0]?.score;
    expect(score([])).toBe(1);
    expect(score(['popularity'])).toBe(0);
  });
});
