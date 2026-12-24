import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type {
  ClearingId,
  CorvidSecrets,
  CorvidSummary,
  FactionId,
  GameState,
  Phase,
  Plot,
  Seat,
} from '../src/index.ts';
import { adjacentTo, warriorsAt } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { revealsNothing } from '../src/view.ts';
import { autumnWorld, deal, loadDice, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. */
type Arrange = (s: GameState) => void;
type Own = { plots: Record<ClearingId, { plot: Plot; isUp: boolean }> };

/** From the start of a phase of one player's turn. The Corvids sit in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], turn: Seat = 0) =>
  new Scene(
    ['corvid', ...others],
    (s) => {
      s.turn.seat = turn;
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
const ownOf = (s: GameState) => s.seats[0]?.own as Own;
function plot(s: GameState, at: ClearingId, name: Plot, isUp = false) {
  put(s, 0, 'plot', at);
  ownOf(s).plots[at] = { plot: name, isUp };
}
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const plots = (s: Scene) => ownOf(s.state).plots;
const tokens = (s: Scene, at: ClearingId) => s.state.board[at]?.tokens.map((t) => t.name);
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as CorvidSummary;
const hand = (s: Scene, seat: Seat) => s.state.hands[seat];

const [FOX, FOX2] = ['anvil-fox-1', 'foxfolk-steel-fox-1'] as const;
const [RABBIT, MOUSE, BIRD] = ['cobbler-rabbit-1', 'root-tea-mouse-1', 'sappers-bird-1'] as const;

describe('setup', () => {
  test('law 13.3: 15 warriors and 8 plots', () => {
    expect(factions.find((f) => f.id === 'corvid')?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 15 },
      plot: { kind: 'token', count: 8 },
    });
  });
  test('law 13.3.2: a warrior in one clearing of each suit', () => {
    const s = new Scene(
      ['corvid', 'marquise'],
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
    s.answer('keep:c1');
    while (s.asked[0]?.startsWith('1 marquise')) s.answer(s.options()[0] as string);
    // The keep stops them from starting in Fox 1 (6.2.2).
    expect(starting(s, 'scatter:')).toHaveLength(11);
    s.answer('scatter:c6');
    expect(s.options()).not.toContain('scatter:c8');
    s.answer('scatter:c3').answer('scatter:c12');
    expect(['c3', 'c6', 'c12'].map((at) => warriors(s, at))).toEqual([1, 1, 1]);
    expect(s.asked).not.toContain('0 corvid.scatter');
  });
});

describe('plots', () => {
  test('law 13.5.2: a warrior for the first, one more for each after it, one plot in a clearing', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c6', 4);
      put(x, 0, 'warrior', 'c4', 1);
      put(x, 0, 'warrior', 'c3', 2);
    });
    s.answer('plot:raid:c6');
    expect(warriors(s, 'c6')).toBe(3);
    expect(tokens(s, 'c6')).toEqual(['plot']);
    expect(summaryOf(s)).toMatchObject({ cost: 2, down: ['c6'], up: {}, actionsLeft: 2 });
    expect(starting(s, 'plot:raid:')).toEqual(['plot:raid:c3']);
    const why = (at: ClearingId) => s.decision().refused?.find((r) => r.action === 'plot' && r.at === at);
    expect(why('c6')?.reason).toMatch(/already/);
    expect(why('c4')?.reason).toMatch(/2 warriors/);
    s.answer('plot:raid:c3');
    expect(warriors(s, 'c3')).toBe(0);
    // Both raids are on the map now.
    expect((s.view(0).own as CorvidSecrets).left).toMatchObject({ raid: 0, bomb: 2 });
  });
  test('law 13.2.2.1: only the Corvids know what lies face down', () => {
    const seenBy = (name: Plot, viewer: Seat | null) =>
      from('daylight', (x) => put(x, 0, 'warrior', 'c6', 2))
        .answer(`plot:${name}:c6`)
        .sentTo(viewer);
    for (const viewer of [null, 1]) expect(seenBy('bomb', viewer)).toBe(seenBy('raid', viewer));
    expect(seenBy('bomb', 0)).not.toBe(seenBy('raid', 0));
  });
  test('nor do others learn it while plots are swapped, or when one is lost', () => {
    const swapped = (a: Plot, b: Plot) =>
      from('daylight', (x) => {
        plot(x, 'c6', a);
        plot(x, 'c4', b);
      }).answer('trick:c6:c4');
    expect(swapped('bomb', 'raid').sentTo(1)).toBe(swapped('raid', 'snare').sentTo(1));
    expect(plots(swapped('bomb', 'raid'))).toMatchObject({ c4: { plot: 'bomb' }, c6: { plot: 'raid' } });
    const lost = (name: Plot) =>
      from(
        'daylight',
        (x) => {
          plot(x, 'c6', name);
          put(x, 1, 'warrior', 'c6', 3);
          loadDice(x, 2, 0);
        },
        ['marquise'],
        1,
      ).answer('battle:c6:0');
    expect(tokens(lost('bomb'), 'c6')).toEqual([]);
    expect(lost('bomb').sentTo(1)).toBe(lost('snare').sentTo(1));
  });
  test('law 13.5.4: only two that lie the same way up', () => {
    const s = from('daylight', (x) => {
      plot(x, 'c6', 'bomb');
      plot(x, 'c4', 'snare', true);
      put(x, 0, 'warrior', 'c3');
    });
    expect(starting(s, 'trick:')).toEqual([]);
    expect(reason(s, 'trick')).toMatch(/both face up/);
  });
  test('law 13.2.1: they craft with plots, face up or down', () => {
    const s = from('birdsong', (x) => {
      deal(x, 0, FOX);
      plot(x, 'c6', 'raid');
    });
    s.answer(`craft:${FOX}:plot:c6:0`);
    expect(score(s)).toBe(2);
  });
});

describe('flipping', () => {
  test('law 13.4.2: a point for each face-up plot, where they have a warrior', () => {
    const s = from('birdsong', (x) => {
      plot(x, 'c6', 'raid');
      plot(x, 'c4', 'snare');
      plot(x, 'c3', 'snare', true);
      put(x, 0, 'warrior', 'c6');
      deal(x, 0, MOUSE);
    });
    expect(starting(s, 'flip:')).toEqual(['flip:c6']);
    s.answer('flip:c6');
    expect(score(s)).toBe(2);
    expect(summaryOf(s).up).toEqual({ c6: 'raid', c3: 'snare' });
    expect(s.view(null).clearings.find((c) => c.id === 'c6')?.tokens).toEqual([
      { seat: 0, name: 'plot', face: { name: 'raid', isHidden: false } },
    ]);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    expect(starting(s, 'craft:')).toEqual([]);
  });
  test('law 13.7.1: a bomb removes every enemy piece, and then itself', () => {
    const s = from('birdsong', (x) => {
      plot(x, 'c6', 'bomb');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6', 3);
      put(x, 1, 'sawmill', 'c6');
      deal(x, 0, MOUSE);
    });
    s.answer('flip:c6');
    expect(score(s)).toBe(2); // the flip and the sawmill
    expect([warriors(s, 'c6'), warriors(s, 'c6', 1)]).toEqual([2, 0]);
    expect(s.state.board.c6).toMatchObject({ buildings: [], tokens: [] });
    expect(plots(s)).toEqual({});
    expect(s.state.seats[0]?.supply.plot).toBe(8);
  });
  test('law 13.7.3: extortion takes a card from each enemy there, and draws one more each Evening', () => {
    const s = from(
      'birdsong',
      (x) => {
        plot(x, 'c6', 'extortion');
        put(x, 0, 'warrior', 'c6');
        put(x, 1, 'warrior', 'c6');
        deal(x, 1, RABBIT);
        deal(x, 2, FOX);
      },
      ['marquise', 'eyrie'],
    );
    s.answer('flip:c6');
    expect([hand(s, 0), hand(s, 1), hand(s, 2)]).toEqual([[RABBIT], [], [FOX]]);
    expect(s.sentTo(2)).not.toContain(RABBIT);
    expect(summaryOf(s).draw).toBe(2);
  });
  test('law 13.7.2: with a snare, enemies cannot place pieces there or leave, but the Corvids can', () => {
    const arrange: Arrange = (x) => {
      plot(x, 'c6', 'snare', true);
      put(x, 0, 'warrior', 'c6');
      put(x, 1, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c4', 1);
    };
    const theirs = from('daylight', arrange, ['marquise'], 1);
    const march = theirs.options().find((o) => o.startsWith('march')) ?? '';
    if (march) theirs.answer(march);
    expect(starting(theirs, 'move:c6:')).toEqual([]);
    expect(starting(theirs, 'move:c4:').length).toBeGreaterThan(0);
    expect(theirs.decision().refused).toContainEqual(
      expect.objectContaining({ from: 'c6', reason: 'A snare stops you from leaving.', lawRef: '13.7.2' }),
    );
    expect(starting(from('daylight', arrange), 'move:c6:').length).toBeGreaterThan(0);
  });
  test('law 9.4.2: the Vagabond can slip out of a snare, but not move', () => {
    const arrange: Arrange = (x) => {
      plot(x, 'c6', 'snare', true);
      put(x, 1, 'pawn', 'c6');
      x.seats[1]?.items.push({ id: 'boot1', item: 'boot', exhausted: false, damaged: false });
    };
    expect(starting(from('daylight', arrange, ['vagabond'], 1), 'move:')).toEqual([]);
    expect(starting(from('birdsong', arrange, ['vagabond'], 1), 'slip:').length).toBeGreaterThan(0);
  });
  test('law 13.7.4: a raid that is removed places a warrior in each clearing next to it', () => {
    const s = from(
      'daylight',
      (x) => {
        plot(x, 'c6', 'raid');
        put(x, 1, 'warrior', 'c6', 3);
        loadDice(x, 2, 0);
      },
      ['marquise'],
      1,
    ).answer('battle:c6:0');
    expect(tokens(s, 'c6')).toEqual([]);
    expect(score(s, 1)).toBe(1);
    for (const at of adjacentTo(s.g, 'c6')) expect(warriors(s, at)).toBe(1);
  });
  test('law 1.5.4: with too few warriors left, the Corvids choose where', () => {
    const s = from('birdsong', (x) => {
      deal(x, 0, FOX);
      put(x, 0, 'warrior', 'c2', 13);
    }).answer(`recruit:fox:${FOX}`);
    expect(s.asked).toEqual(['0 corvid.muster']);
    s.answer('muster', { c1: 1, c8: 1 });
    expect(['c1', 'c6', 'c8', 'c10'].map((at) => warriors(s, at))).toEqual([1, 0, 1, 0]);
  });
});

test('law 13.4.3: any card recruits once, and a bird card for one suit', () => {
  const s = from('birdsong', (x) => deal(x, 0, BIRD, FOX));
  expect(starting(s, 'recruit:')).toHaveLength(4);
  s.answer(`recruit:mouse:${BIRD}`);
  expect(['c3', 'c5', 'c7', 'c11'].map((at) => warriors(s, at))).toEqual([1, 1, 1, 1]);
  expect(s.state.discard).toEqual([BIRD]);
  expect(s.state.turn.phase).toBe('daylight');
});

test('law 13.2.5: a face-down plot deals an extra hit in defence, even without warriors', () => {
  const s = from(
    'daylight',
    (x) => {
      plot(x, 'c6', 'bomb');
      put(x, 1, 'warrior', 'c6', 3);
      loadDice(x, 0, 0);
    },
    ['marquise'],
    1,
  );
  const o = s.decision().options.find((x) => x.id === 'battle:c6:0');
  expect(o?.battle?.extra.defender).toEqual([{ name: 'Embedded Agents', count: 1 }]);
  s.answer('battle:c6:0');
  expect(warriors(s, 'c6', 1)).toBe(2);
});

describe('exposure', () => {
  const facing = (name: Plot, ...cards: string[]) =>
    from(
      'daylight',
      (x) => {
        plot(x, 'c6', name);
        plot(x, 'c4', 'snare');
        put(x, 1, 'warrior', 'c6');
        deal(x, 1, ...cards);
      },
      ['marquise', 'eyrie'],
      1,
    );
  test('law 13.2.4: a right guess removes the plot for a point, and a raid places nobody', () => {
    const s = facing('raid', FOX, MOUSE, BIRD);
    expect(starting(s, 'expose:')).toEqual(['expose:0:c6']);
    s.answer('expose:0:c6');
    s.answer('guess:raid');
    expect(s.options()).toEqual([`show:${FOX}`, `show:${BIRD}`, 'back']);
    s.answer(`show:${FOX}`);
    expect(tokens(s, 'c6')).toEqual([]);
    expect(score(s, 1)).toBe(1);
    expect(hand(s, 1)).toEqual([FOX, MOUSE, BIRD]);
    expect(
      adjacentTo(s.g, 'c6')
        .map((at) => warriors(s, at))
        .every((n) => n === 0),
    ).toBe(true);
    // The Corvids saw the card, the others did not.
    expect(s.sentTo(0)).toContain(FOX);
    expect(s.sentTo(2)).not.toContain(FOX);
    expect(s.sentTo(null)).not.toContain(FOX);
  });
  test('law 13.2.4: a wrong guess costs the card, and can be made again', () => {
    const s = facing('raid', FOX, FOX2).answer('expose:0:c6').answer('guess:bomb').answer(`show:${FOX}`);
    expect([hand(s, 0), hand(s, 1)]).toEqual([[FOX], [FOX2]]);
    expect(tokens(s, 'c6')).toEqual(['plot']);
    expect(s.sentTo(2)).not.toContain(FOX);
    // Nobody but the Corvids learns more than that it is no bomb.
    expect(s.sentTo(1)).not.toMatch(/"plot":"raid"/);
    expect(starting(s, 'expose:')).toEqual(['expose:0:c6']);
  });
  test('without a matching card the reason is given', () => {
    const s = facing('raid', MOUSE);
    expect(starting(s, 'expose:')).toEqual([]);
    expect(reason(s, 'expose')).toMatch(/matches/);
  });
});

test('law 13.6: one more action instead of drawing', () => {
  const arrange: Arrange = (x) => {
    put(x, 0, 'warrior', 'c6', 2);
    plot(x, 'c4', 'extortion', true);
  };
  const drawn = from('evening', arrange);
  expect(drawn.asked).toEqual(['0 turn.action']);
  expect(hand(drawn.answer('end'), 0)).toHaveLength(2);
  const exerted = from('evening', arrange).answer('plot:bomb:c6');
  expect(tokens(exerted, 'c6')).toEqual(['plot']);
  expect(hand(exerted, 0)).toEqual([]);
  expect(exerted.state.turn.seat).toBe(1);
});
