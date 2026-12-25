import { describe, expect, test } from 'vitest';
import type { ClearingId, FactionId, GameState } from '../../src/index.ts';
import { viewFor } from '../../src/index.ts';
import { placePieces } from '../../src/rules/pieces.ts';
import { autumnWorld, deal, put, Scene } from '../scene.ts';
import { realCardRules } from '../stubs/index.ts';
import { acts, phase, type Situation } from './table.ts';

const BOT = 'clockwork-corvid';
const [FOX, MOUSE] = ['tax-collector-fox-1', 'mouse-in-a-sack-mouse-1'];
type Plot = 'bomb' | 'snare' | 'extortion' | 'raid';
type Plots = Record<ClearingId, [Plot, ('up' | 'down')?]>;
function lay(s: GameState, seat: number, plots: Plots) {
  const there = s.seats[seat];
  if (!there) return;
  there.own = {
    plots: Object.fromEntries(
      Object.entries(plots).map(([at, [plot, side]]) => [at, { plot, isUp: side === 'up' }]),
    ),
    placed: { turn: 0, count: 0 },
  };
  for (const at of Object.keys(plots)) put(s, seat, 'plot', at);
}
const plotsOf = (s: Scene, seat = 0) =>
  (s.state.seats[seat]?.own as { plots: Record<ClearingId, { plot: Plot; isUp: boolean }> } | undefined)
    ?.plots ?? {};
const corvids = (
  name: 'birdsong' | 'daylight' | 'evening',
  { plots = {}, also, ...x }: Omit<Situation, 'bot'> & { plots?: Plots },
) =>
  phase(name, {
    bot: BOT,
    ...x,
    also(s) {
      lay(s, 0, plots);
      also?.(s);
    },
  });

describe('rootbotics 11: Cogwheel Corvids', () => {
  test('11.4.3: two warriors in each of two clearings, those without a plot first', () => {
    const s = corvids('birdsong', {
      pieces: [{ warrior: { c6: 1, c8: 3 } }],
      plots: { c8: ['raid', 'up'] },
      deck: [FOX],
    });
    const placed = acts(s).filter((x) => x.startsWith('place'));
    expect(placed).toHaveLength(2);
    expect(placed[0]).toBe('place:warrior:c6');
    expect(placed).not.toContain('place:warrior:c8');
  });
  test('11.4.3.II: without warriors left, the plot thickens first', () => {
    const s = corvids('birdsong', {
      pieces: [{ warrior: { c2: 7, c3: 7 } }],
      deck: [FOX],
      choice: { level: 'easy' },
    });
    const did = acts(s).filter((x) => x.startsWith('place'));
    expect(did[1]).toMatch(/^place:plot:c[23]$/);
    expect(did[2]).toMatch(/^place:warrior/);
  });
  test('11.4.4, 11.7.1: a flipped bomb removes everything, and another plot takes its place', () => {
    const s = corvids('birdsong', {
      pieces: [{}, { warrior: { c1: 3 }, roost: { c1: 1 } }],
      plots: { c1: ['bomb'], c2: ['snare', 'up'] },
      deck: [MOUSE],
    });
    acts(s);
    expect(s.state.board.c1).toMatchObject({ warriors: {}, buildings: [] });
    expect(plotsOf(s).c1?.isUp).toBe(true);
    // The item on the order card, two face up, and the roost.
    expect(s.state.seats[0]?.score).toBe(1 + 2 + 1);
  });
  test('11.8.1: a bot loses only two pieces, warriors first', () => {
    const s = corvids('birdsong', {
      others: ['clockwork-eyrie'],
      pieces: [{}, { warrior: { c1: 1 }, roost: { c1: 1 } }],
      plots: { c1: ['bomb'] },
      deck: [MOUSE],
    });
    acts(s);
    expect(s.state.board.c1).toMatchObject({ warriors: {}, buildings: [] });
    const many = corvids('birdsong', {
      others: ['clockwork-eyrie'],
      pieces: [{}, { warrior: { c1: 5 }, roost: { c1: 1 } }],
      plots: { c1: ['bomb'] },
      deck: [MOUSE],
    });
    acts(many);
    expect(many.state.board.c1).toMatchObject({ warriors: { 1: 3 }, buildings: [{ name: 'roost' }] });
  });
  test('11.7.3, 11.6.1: extortion costs a card, and scores each Evening', () => {
    const s = corvids('birdsong', {
      pieces: [{}, { warrior: { c1: 1 } }],
      plots: { c1: ['extortion'] },
      deck: [MOUSE],
      also: (state) => deal(state, 1, FOX),
    });
    acts(s);
    expect(s.state.hands[1]).toEqual([]);
    const evening = corvids('evening', {
      plots: { c1: ['extortion', 'up'], c2: ['extortion', 'up'] },
      order: FOX,
    });
    acts(evening);
    expect(evening.state.seats[0]?.score).toBe(2);
  });
  test('11.5.2 to 11.5.4: moves away from face-up plots, plots, and the plot thickens', () => {
    const s = corvids('daylight', {
      pieces: [{ warrior: { c1: 4, c5: 1, c6: 1 } }],
      plots: { c1: ['raid', 'up'] },
      order: FOX,
    });
    expect(acts(s)).toEqual(['move:c1', 'place:plot:c6', 'place:plot:c5']);
    expect(plotsOf(s).c5?.isUp).toBe(false);
  });
  test('nobody learns which plot lies face down', () => {
    const s = corvids('daylight', { pieces: [{ warrior: { c6: 1 } }], order: FOX });
    acts(s);
    expect(plotsOf(s).c6).toBeDefined();
    const view = JSON.stringify(viewFor(s.state, 1, realCardRules));
    expect(view).not.toMatch(/bomb|raid|snare/);
  });

  const gamble = (guess: Plot) => {
    const s = corvids('birdsong', {
      pieces: [{}, { warrior: { c1: 1 } }],
      plots: { c1: ['extortion'] },
      deck: [MOUSE],
      choice: { traits: ['gamble'] },
      also: (state) => deal(state, 1, FOX),
    });
    acts(s);
    expect(s.asked[0]).toBe('1 clockwork-corvid.flip');
    s.answer(`guess:${guess}`);
    return [s.state.seats[0]?.score, s.state.seats[1]?.score, s.state.hands[1]?.length];
  };
  // They craft an item first.
  test('Gamble: right means a point and no effect, wrong gives them one', () => {
    expect(gamble('extortion')).toEqual([2, 1, 1]);
    expect(gamble('raid')).toEqual([3, 0, 0]);
  });
});

describe('rootbotics 11.8.2: snares and bots', () => {
  const beside = (bot: FactionId, run: ConstructorParameters<typeof Scene>[2]) =>
    new Scene(
      [bot, 'corvid'],
      (s) => {
        lay(s, 1, { c1: ['snare', 'up'] });
        put(s, 0, 'warrior', 'c1', 5);
      },
      run,
      autumnWorld,
    );
  test('a bot that would place there removes the snare instead, a person cannot', () => {
    const s = beside('clockwork-marquise', (c) => void placePieces(c, 0, 'warrior', 'c1', 2));
    expect(plotsOf(s, 1)).toEqual({});
    expect(s.state.board.c1?.warriors[0]).toBe(5);
    expect(s.state.seats[0]?.score).toBe(1);
    const person = beside('marquise', (c) => void placePieces(c, 0, 'warrior', 'c1', 2));
    expect(plotsOf(person, 1).c1).toBeDefined();
  });
  test('nor does it leave with its warriors', () => {
    const s = phase('daylight', {
      bot: 'clockwork-marquise',
      others: ['corvid'],
      pieces: [{ warrior: { c1: 5 } }],
      order: FOX,
      choice: { level: 'easy' },
      also: (state) => lay(state, 1, { c1: ['snare', 'up'] }),
    });
    acts(s);
    expect(plotsOf(s, 1)).toEqual({});
  });
});
