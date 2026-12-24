import { describe, expect, test } from 'vitest';
import { STANDARD } from '../src/game.ts';
import {
  type FactionId,
  type GameState,
  MAPS,
  mapFor,
  type Option,
  type Phase,
  setUp,
} from '../src/index.ts';
import { moveOptions, takeMove, warriorsAt } from '../src/kit.ts';
import { autumnWorld, deal, equip, put, Scene } from './scene.ts';
import { autumnGame } from './stubs/index.ts';

type Arrange = (s: GameState) => void;
const on = (map: string) => ({
  ...autumnWorld,
  game: (chosen: FactionId[]) => autumnGame(chosen, 1, { ...STANDARD, map }),
});
/** The turn of seat 0, from the start of a phase. */
const turn = (map: string, factions: FactionId[], arrange: Arrange, phase: Phase = 'daylight') =>
  new Scene(
    factions,
    (s) => {
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    on(map),
  );
const clearings = (options: Option[], ending = '') =>
  options
    .filter((o) => (ending ? o.id.endsWith(ending) : !o.ferry))
    .map((o) => (o.to?.at === 'clearing' ? o.to.clearing : ''));
const ferried = (s: Scene, seat = 0, from = 'c12') =>
  clearings(
    moveOptions(s.g, seat, (at) => at === from),
    ':ferry',
  );
/** Who drew a card. */
const drawn = (s: Scene) =>
  s.find('cardMoved').flatMap((e) => (e.from.zone === 'deck' && e.to.zone === 'hand' ? [e.to.seat] : []));
const refusal = (s: Scene, from: string, at: string) =>
  s.decision().refused?.find((r) => r.from === from && r.at === at)?.reason;

describe('setup', () => {
  test('law 19.1: twelve suit markers are dealt at random, four of each', () => {
    const suits = (seed: number) =>
      setUp(['marquise', 'eyrie'], [seed, 2, 3, 4], { ...STANDARD, map: 'winter' }).terrain?.suits ?? {};
    for (const suit of ['fox', 'rabbit', 'mouse'])
      expect(Object.values(suits(1)).filter((x) => x === suit)).toHaveLength(4);
    expect(suits(1)).not.toEqual(suits(2));
  });
  test('the Autumn map has its suits printed', () => {
    expect(setUp(['marquise', 'eyrie'], [1, 2, 3, 4]).terrain).toBeUndefined();
  });
  test('law 25.5.1: the Marsh is played with twelve clearings, and any of the eight floodings', () => {
    const floodings = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = setUp(['marquise', 'eyrie'], [seed, 2, 3, 4], { ...STANDARD, map: 'marsh' });
      floodings.add(String(s.terrain?.flooded));
      expect(Object.keys(s.board).toSorted()).toEqual(
        mapFor('marsh', s.terrain)
          .clearings.map((c) => c.id)
          .toSorted(),
      );
      expect(Object.values(s.board).filter((c) => c.ruin)).toHaveLength(4);
    }
    expect(floodings.size).toBe(8);
  });
  test('everybody sees what lies on the map', () => {
    for (const { id } of MAPS) {
      const s = turn(id, ['marquise', 'eyrie'], () => {});
      expect(s.view(null).terrain).toEqual(s.state.terrain);
    }
  });
});

describe('law 25.3.5: the Ferry', () => {
  const start = (arrange: Arrange, factions: FactionId[] = ['marquise', 'eyrie']) =>
    turn('lake', factions, arrange);
  test('takes warriors to any clearing by the lake, once a turn, and draws a card', () => {
    let s = start((x) => put(x, 0, 'warrior', 'c12', 4));
    expect(s.state.terrain?.ferry).toBe('c12'); // 25.3.1
    expect(ferried(s)).toEqual(['c5', 'c7', 'c10']);
    s = s.answer('move:c12:c5:ferry', 3);
    expect(warriorsAt(s.g, 'c5', 0)).toBe(3);
    expect(s.state.terrain?.ferry).toBe('c5');
    expect(drawn(s)).toEqual([0]);
    // The second move of the march.
    expect(s.options().filter((o) => o.endsWith(':ferry'))).toEqual([]);
  });
  test('stays where it is when warriors go on foot', () => {
    const s = start((x) => put(x, 0, 'warrior', 'c12', 4)).answer('move:c12:c8', 1);
    expect(s.state.terrain?.ferry).toBe('c12');
    expect(drawn(s)).toEqual([]);
  });
  test('needs rule of either end, even for those who swim', () => {
    const s = start(
      (x) => {
        put(x, 0, 'warrior', 'c12', 1);
        put(x, 1, 'warrior', 'c12', 2);
        put(x, 1, 'warrior', 'c5', 2);
        put(x, 1, 'warrior', 'c7', 2);
        put(x, 0, 'warrior', 'c10', 1);
      },
      ['riverfolk', 'marquise'],
    );
    expect(ferried(s)).toEqual(['c10']);
    // 25.3.2: they swim anywhere on the lake.
    expect(clearings(moveOptions(s.g, 0, (at) => at === 'c12')).toSorted()).toEqual(['c10', 'c5', 'c7']);
  });
  test('is only where it lies', () => {
    expect(
      ferried(
        start((x) => put(x, 0, 'warrior', 'c7', 1)),
        0,
        'c7',
      ),
    ).toEqual([]);
  });
  test('law 9.2.2: takes the pawn of the Vagabond, who slips with it and draws a card', () => {
    let s = start(
      (x) => {
        x.pawns[0] = { at: 'clearing', clearing: 'c12' };
        put(x, 1, 'warrior', 'c12', 2);
        equip(x, 0, 'boot');
      },
      ['vagabond', 'marquise'],
    );
    s = s.answer('move:c5:ferry');
    expect(s.state.pawns[0]).toEqual({ at: 'clearing', clearing: 'c5' });
    expect(s.state.terrain?.ferry).toBe('c5');
    expect(drawn(s)).toEqual([0]);
  });
  test('law 25.3.5: everyone whose pieces go along draws a card', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => put(x, 0, 'warrior', 'c12', 2),
      (c) => {
        const o = moveOptions(c, 0).find((x) => x.id === 'move:c12:c10:ferry') as Option;
        takeMove(c, 0, o, 2);
      },
      on('lake'),
    );
    expect(s.order('piecesMoved', 'ferryMoved', 'cardMoved')).toEqual([
      'piecesMoved',
      'ferryMoved',
      'cardMoved',
    ]);
  });
  test('comes back at the next turn', () => {
    const s = start((x) => {
      put(x, 0, 'warrior', 'c12', 2);
      x.turn.used = ['ferry'];
    });
    expect(ferried(s)).toEqual([]);
    while (s.state.turn.number === 1)
      s.answer(s.options().includes('end') ? 'end' : (s.options()[0] as string));
    expect(s.state.turn.used).not.toContain('ferry');
  });
});

describe('law 25.4: the Mountain', () => {
  const start = (arrange: Arrange, phase?: Phase) => turn('mountain', ['marquise', 'eyrie'], arrange, phase);
  test('law 25.4.2: a closed path is no way, and says so', () => {
    const s = start((x) => put(x, 0, 'warrior', 'c2', 2));
    expect(clearings(s.decision().options)).not.toContain('c3');
    expect(refusal(s, 'c2', 'c3')).toBe('This path is closed.');
  });
  test('law 25.4.3: any card opens one beside your pieces, for a point, once a turn', () => {
    const s = start((x) => {
      put(x, 0, 'warrior', 'c2', 2);
      put(x, 0, 'warrior', 'c12', 1);
      deal(x, 0, 'ambush-fox-1', 'ambush-bird-1');
    });
    const paths = s.options().filter((o) => o.startsWith('openPath:'));
    expect(new Set(paths.map((o) => o.split(':')[1]))).toEqual(new Set(['c2-c3', 'c2-c4', 'c11-c12']));
    const card = s.state.hands[0]?.[0] as string;
    s.answer(`openPath:c2-c3:${card}`);
    expect(s.state.seats[0]?.score).toBe(1);
    expect(s.state.discard).toContain(card);
    expect(s.state.terrain?.opened).toEqual(['c2-c3']);
    expect(s.options().filter((o) => o.startsWith('openPath:'))).toEqual([]);
    expect(s.decision().unavailable.find((u) => u.action === 'openPath')?.reason).toMatch(/this turn/);
    s;
    expect(s.options()).toContain('move:c2:c3');
  });
  test('law 25.4.3: not without a card or a piece there', () => {
    const why = (arrange: Arrange) =>
      start(arrange)
        .decision()
        .unavailable.find((u) => u.action === 'openPath')?.reason;
    expect(why((x) => put(x, 0, 'warrior', 'c2'))).toMatch(/no card/);
    expect(
      why((x) => {
        put(x, 0, 'warrior', 'c5');
        deal(x, 0, 'ambush-fox-1');
      }),
    ).toMatch(/no pieces/);
  });
  test('law 25.4.4: whoever rules the Tower at the end of their Evening scores a point', () => {
    const played = (count: number, enemies: number) => {
      const s = start((x) => {
        if (count) put(x, 0, 'warrior', 'c5', count);
        if (enemies) put(x, 1, 'warrior', 'c5', enemies);
      }, 'evening');
      while (s.state.turn.number === 1) s.answer(s.options()[0] as string);
      return s.state.seats.map((x) => x.score);
    };
    expect(played(2, 0)).toEqual([1, 0]);
    expect(played(0, 2)).toEqual([0, 0]); // not in the turn of another
    expect(played(1, 1)).toEqual([0, 0]);
  });
});

test('law 25.5.2.1: a flooded path of the Marsh is no way, and nobody can open it', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const world = {
      ...autumnWorld,
      game: (x: FactionId[]) => autumnGame(x, seed, { ...STANDARD, map: 'marsh' }),
    };
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        for (const at of Object.keys(x.board)) put(x, 0, 'warrior', at);
        x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'daylight', since: 0 } }];
      },
      undefined,
      world,
    );
    const { clearings: dry, closed = [] } = mapFor('marsh', s.state.terrain);
    const inside = closed.filter((path) => path.every((at) => dry.some((c) => c.id === at)));
    for (const [a, b] of inside) {
      expect(s.options()).not.toContain(`move:${a}:${b}`);
      expect(refusal(s, a, b)).toBe('This path is flooded.');
    }
    expect(s.decision().unavailable.map((u) => u.action)).not.toContain('openPath');
  }
});
