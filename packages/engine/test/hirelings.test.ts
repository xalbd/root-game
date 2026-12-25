import { describe, expect, test } from 'vitest';
import { mapFor } from '../src/content/terrain.ts';
import {
  type ClearingId,
  type FactionId,
  type GameState,
  HIRELINGS,
  type HirelingId,
  type Phase,
  type Seat,
  STANDARD,
  setUp,
} from '../src/index.ts';
import {
  canPlace,
  doesRule,
  placePieces,
  removePieces,
  rulerOf,
  score,
  startBattle,
  suitsOf,
  warriorsAt,
} from '../src/kit.ts';
import { revealsNothing } from '../src/view.ts';
import { autumnWorld, deal, equip, hire, loadDice, pull, put, Scene } from './scene.ts';

/** Law 22 and 19.6, and the cards of the hirelings, which say the rest. On the Autumn map. */

type Arrange = (s: GameState) => void;
/** The turn of seat 0, from the start of a phase. The first hireling has seat 2 in a game of two. */
const turn = (arrange: Arrange, phase: Phase = 'daylight', factions: FactionId[] = ['marquise', 'eyrie']) =>
  new Scene(
    factions,
    (s) => {
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
const still = (arrange: Arrange, factions: FactionId[] = ['marquise', 'eyrie']) =>
  new Scene(factions, arrange, undefined, autumnWorld);
const H: Seat = 2;
const RIVER = 'c7';
const usable = (s: Scene, id: HirelingId) =>
  s
    .options()
    .filter((o) => o.startsWith(`use:${id}.`))
    .map((o) => o.split(':').slice(2).join(':'));
const use = (s: Scene, id: HirelingId, option: string) =>
  s.answer(s.options().find((o) => o.startsWith(`use:${id}.`) && o.endsWith(`:${option}`)) ?? option);
const at = (s: Scene, seat: Seat, where: ClearingId) => warriorsAt(s.g, where, seat);
const total = (s: Scene, seat: Seat) =>
  Object.values(s.state.board).reduce((n, c) => n + (c.warriors[seat] ?? 0), 0);
const pawnAt = (s: Scene, seat: Seat) => {
  const p = s.state.pawns[seat];
  return p?.at === 'clearing' ? p.clearing : undefined;
};

describe('law 19.6: setting up hirelings', () => {
  const ALL = HIRELINGS.map((h) => h.id);
  const dealt = (factions: FactionId[], seed = 1, from = ALL) =>
    (setUp(factions, [seed, 2, 3, 4], { ...STANDARD, hirelings: from }).hirelings ?? []).map((h) => h.id);
  const isDemoted = (id: HirelingId) => HIRELINGS.some((h) => h.demoted.id === id);
  test('law 19.6.1 and 19.6.2: three of them, one more demoted with every player over two', () => {
    for (const [n, factions] of [
      [0, ['eyrie', 'duchy']],
      [1, ['eyrie', 'duchy', 'corvid']],
      [2, ['eyrie', 'duchy', 'corvid', 'cult']],
    ] as const)
      for (let seed = 1; seed < 9; seed++) {
        const three = dealt([...factions], seed);
        expect(three).toHaveLength(3);
        expect(three.filter(isDemoted)).toHaveLength(n);
      }
  });
  test('law 19.6.5: none that comes from a faction in play', () => {
    for (let seed = 1; seed < 30; seed++) {
      const three = dealt(['marquise', 'eyrie'], seed);
      for (const id of ['patrol', 'physicians', 'dynasty', 'nobles']) expect(three).not.toContain(id);
    }
  });
  test('law 19.6.3: before the factions, the last player sets up the first and the player before them the second', () => {
    const s = still((x) => {
      for (const id of ['bearers', 'protector', 'band'] as const) hire(x, id, null);
      x.stack.push({ id: 1, kind: 'hirelings.setup', step: 'next', data: 0 });
    });
    const asked: string[] = [];
    while (s.asked[0] !== '0 idle') {
      asked.push(s.asked[0] as string);
      s.answer(s.options()[0] as string);
    }
    expect(asked).toEqual([1, 1, 0, 1, 1].map((x) => `${x} hirelings.place`));
    expect([total(s, 2), pawnAt(s, 3), total(s, 4)]).toEqual([2, 'c1', 2]);
  });
});

describe('law 22.1: gaining and losing hirelings', () => {
  const scored = (points: number, before = 0) =>
    new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        hire(x, 'patrol', null);
        (x.seats[0] as { score: number }).score = before;
      },
      (c) => score(c, [{ seat: 0, points, reason: 'a test' }]),
      autumnWorld,
    );
  test('law 22.1.1: a marker is earned on the 4th, 8th and 12th space, also on the way past it', () => {
    expect(scored(3).find('hirelingEarned')).toEqual([]);
    expect(scored(1, 3).find('hirelingEarned')).toMatchObject([{ seat: 0, space: 4 }]);
    expect(
      scored(9)
        .find('hirelingEarned')
        .map((e) => e.space),
    ).toEqual([4, 8]);
    expect(scored(9).state.hiring).toEqual({ markers: [12], earned: { 0: 2 } });
  });
  test('law 22.1.1: a space gives only one', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => void hire(x, 'patrol', null),
      (c) => {
        score(c, [{ seat: 0, points: 5, reason: 'a test' }]);
        score(c, [{ seat: 1, points: 5, reason: 'a test' }]);
        score(c, [{ seat: 0, points: -3, reason: 'a test' }]);
        score(c, [{ seat: 0, points: 3, reason: 'a test' }]);
      },
      autumnWorld,
    );
    expect(s.find('hirelingEarned')).toHaveLength(1);
  });
  const end = (arrange: Arrange, factions: FactionId[] = ['marquise', 'eyrie', 'alliance']) =>
    still((x) => {
      arrange(x);
      x.stack.push({ id: 1, kind: 'hirelings.turn', step: 'tire', data: null });
    }, factions);
  test('law 22.1.1 and 22.1.2: whoever earned one takes any that is free, and rolls for control', () => {
    const s = end((x) => {
      for (const id of ['patrol', 'dynasty', 'nobles'] as const) hire(x, id, null);
      (x.hirelings?.[0] as { controller: Seat }).controller = 1;
      x.hiring = { markers: [8, 12], earned: { 0: 1 } };
    });
    expect(s.asked).toEqual(['0 hirelings.take']);
    expect(s.options()).toEqual(['hire:4', 'hire:5']);
    s.answer('hire:5');
    const [e] = s.find('hirelingHired');
    expect(e).toMatchObject({ hireling: 5, seat: 0, from: null });
    expect(s.state.hirelings?.[2]).toMatchObject({ controller: 0, left: e?.count });
    expect(s.state.hiring?.earned[0]).toBe(0);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 22.1.2: only the gold pips count for whoever has the most points, or is tied for it', () => {
    const rolled = (mine: number, theirs: number, seed: number) => {
      const s = end(
        (x) => {
          hire(x, 'nobles', null);
          x.hiring = { markers: [], earned: { 0: 1 } };
          x.seats.forEach((p, i) => {
            p.score = i === 0 ? mine : theirs;
          });
          x.rng = [seed, 5, 6, 7];
        },
        ['marquise', 'eyrie'],
      );
      return s.find('hirelingHired')[0];
    };
    for (let seed = 1; seed < 20; seed++) {
      const ahead = rolled(9, 4, seed);
      expect(ahead?.count).toBe(ahead?.pips.gold);
      expect(rolled(4, 4, seed)?.count).toBe(ahead?.pips.gold);
      expect(rolled(4, 9, seed)?.count).toBe((ahead?.pips.gold ?? 0) + (ahead?.pips.red ?? 0));
    }
  });
  test('law 22.1.3: they stay one marker shorter, and with none left go to another player, who rolls', () => {
    const s = end((x) => {
      x.turn.number = 4;
      hire(x, 'nobles', 0, 2);
      hire(x, 'divers', 0, 1);
      hire(x, 'patrol', 1, 1);
    });
    expect(s.state.hirelings?.map((h) => h.left)).toEqual([1, 0, 1]);
    expect(s.asked).toEqual(['0 hirelings.give']);
    expect(s.options()).toEqual(['give:4:1', 'give:4:2']);
    s.answer('give:4:2');
    expect(s.state.hirelings?.[1]?.controller).toBe(2);
    expect(s.find('hirelingHired')).toMatchObject([{ hireling: 4, seat: 2, from: 0 }]);
  });
  test('law 22.1.3: nothing leaves in the turn in which it came', () => {
    const s = end((x) => {
      hire(x, 'nobles', 0, 1);
      (x.hirelings?.[0] as { since: number }).since = x.turn.number;
    });
    expect(s.find('hirelingTired')).toEqual([]);
  });
});

describe('law 22.3: whose pieces they are', () => {
  test('law 22.3.1: they count for the rule of their controller, alone or together', () => {
    const s = still((x) => {
      put(x, hire(x, 'patrol', 0), 'warrior', 'c1');
      put(x, H, 'warrior', 'c2');
      put(x, 0, 'warrior', 'c2');
      put(x, 1, 'warrior', 'c2', 2);
    });
    expect(doesRule(s.g, 0, 'c1')).toBe(true);
    // Two against two, and the Eyrie win ties (Law 7.2.2).
    expect(doesRule(s.g, 1, 'c2')).toBe(true);
    expect(s.view(0).clearings.find((c) => c.id === 'c1')?.ruler).toBe(0);
  });
  test('law 22.3.1: without a controller they rule for themselves', () => {
    const s = still((x) => {
      put(x, hire(x, 'patrol', null), 'warrior', 'c1', 2);
      put(x, 0, 'warrior', 'c1');
    });
    expect(rulerOf(s.g, 'c1')).toBe(H);
    expect(doesRule(s.g, 0, 'c1')).toBe(false);
  });
  test('law 22.3.2: everyone but their controller can battle them', () => {
    const battles = (controller: Seat | null) =>
      turn((x) => {
        put(x, hire(x, 'patrol', controller), 'warrior', 'c1');
        put(x, 0, 'warrior', 'c1');
      })
        .options()
        .filter((o) => o.startsWith('battle:'));
    expect(battles(null)).toEqual(['battle:c1:2']);
    expect(battles(1)).toEqual(['battle:c1:2']);
    expect(battles(0)).toEqual([]);
  });
  const fight = (attacker: Seat, defender: Seat, arrange: Arrange) =>
    new Scene(['marquise', 'eyrie'], arrange, (c) => startBattle(c, attacker, defender, 'c7'), autumnWorld);
  test('law 22.3.5: their controller can play no ambush for them, and nobody is asked', () => {
    const s = fight(0, H, (x) => {
      put(x, hire(x, 'patrol', 1), 'warrior', 'c7', 3);
      put(x, 0, 'warrior', 'c7', 3);
      deal(x, 1, 'ambush-mouse-1');
      loadDice(x, 1, 1);
    });
    expect(s.asked).toEqual(['0 idle']);
    expect([at(s, 0, 'c7'), at(s, H, 'c7')]).toEqual([2, 2]);
  });
  test('law 22.3.6: only players score, for what they remove of a hireling and never through one', () => {
    const lost = (by: Seat, victim: Seat, name: string) =>
      new Scene(
        ['marquise', 'eyrie'],
        (x) => {
          hire(x, 'vaults', 1);
          put(x, victim, name, 'c7');
        },
        (c) => removePieces(c, 'effect', [{ seat: victim, kind: 'building', name, count: 1, at: 'c7', by }]),
        autumnWorld,
      ).find('scored');
    expect(lost(0, H, 'vault')).toMatchObject([{ seat: 0, points: 1 }]);
    expect(lost(H, 0, 'sawmill')).toEqual([]);
  });
  test('law 22.3.7: Outrage is paid by their controller, and by nobody if they have none', () => {
    const removed = (controller: Seat | null) =>
      new Scene(
        ['alliance', 'eyrie'],
        (x) => {
          hire(x, 'patrol', controller);
          put(x, 0, 'sympathy', 'c1');
          deal(x, 1, 'ambush-fox-1');
        },
        (c) =>
          removePieces(c, 'effect', [
            { seat: 0, kind: 'token', name: 'sympathy', count: 1, at: 'c1', by: H },
          ]),
        autumnWorld,
      );
    const paid = removed(1);
    expect(paid.asked[0]).toMatch(/^1 /);
    expect(removed(null).asked).toEqual(['0 idle']);
  });
});

describe('Forest Patrol and Feline Physicians', () => {
  test('one of each group that is removed goes on the card, and all come back together', () => {
    const s = new Scene(
      ['eyrie', 'alliance'],
      (x) => {
        put(x, hire(x, 'patrol', 0), 'warrior', 'c1', 3);
        put(x, H, 'warrior', 'c5');
      },
      (c) =>
        removePieces(c, 'effect', [{ seat: H, kind: 'warrior', name: 'warrior', count: 2, at: 'c1', by: 1 }]),
      autumnWorld,
    );
    expect(s.state.hirelings?.[0]?.state).toMatchObject({ boxed: 1, supply: { warrior: 9 } });
    const back = turn(
      (x) => {
        put(x, hire(x, 'patrol', 0), 'warrior', 'c1');
        const own = x.hirelings?.[0]?.state as { boxed: number; supply: Record<string, number> };
        own.boxed = 3;
        own.supply.warrior = 8;
      },
      'daylight',
      ['alliance', 'eyrie'],
    );
    expect(usable(back, 'patrol')).toEqual(['act', 'muster:c1']);
    use(back, 'patrol', 'muster:c1');
    expect(at(back, H, 'c1')).toBe(4);
    expect(usable(back, 'patrol')).toEqual([]);
  });
  test('they may move, and then they may battle', () => {
    const s = turn((x) => {
      put(x, hire(x, 'patrol', 0), 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c2');
    });
    use(s, 'patrol', 'act');
    expect(s.decision()).toMatchObject({ seat: 0, as: H, kind: 'hirelings.move' });
    s.answer('move:c1:c2', 3);
    expect(s.options()).toEqual(['battle:c2:1', 'done']);
    s.answer('battle:c2:1');
    expect(s.find('battleStarted')).toMatchObject([{ attacker: H, defender: 1, at: 'c2' }]);
  });
  const wounded = (cards: string[], home = true) =>
    new Scene(
      ['eyrie', 'alliance'],
      (x) => {
        hire(x, 'physicians', 0);
        put(x, 0, 'warrior', 'c1', 3);
        if (home) put(x, 0, 'roost', 'c5');
        deal(x, 0, ...cards);
      },
      (c) =>
        removePieces(c, 'effect', [{ seat: 0, kind: 'warrior', name: 'warrior', count: 3, at: 'c1', by: 1 }]),
      autumnWorld,
    );
  test('Feline Physicians bring back everyone lost in a clearing for one card of its suit', () => {
    const s = wounded(['ambush-fox-1', 'ambush-mouse-1']);
    expect(s.asked).toEqual(['0 physicians.card']);
    s.answer(s.options().find((o) => o.includes('ambush-fox-1')) as string);
    if (s.asked[0] === '0 physicians.place') s.answer('heal:c5');
    expect(at(s, 0, 'c5')).toBe(3);
    expect(s.state.discard).toEqual(['ambush-fox-1']);
  });
  test('but not without a clearing to bring them to', () => {
    expect(wounded(['ambush-fox-1'], false).asked).toEqual(['0 idle']);
  });
});

describe('Last Dynasty and Bluebird Nobles', () => {
  test('with none on the map, all five come to the edge and battle', () => {
    const s = turn((x) => {
      hire(x, 'dynasty', 0);
      put(x, 1, 'warrior', 'c5');
    });
    use(s, 'dynasty', 'act');
    expect(s.options()).toHaveLength(9);
    for (const c of ['c4', 'c6', 'c7']) expect(s.options()).not.toContain(`place:${c}`);
    s.answer('place:c5');
    expect(s.asked).toEqual(['0 hirelings.battle']);
    expect(s.options()).toEqual(['battle:c5:1']);
  });
  test('where they rule they move all together, and battle there if they can', () => {
    const s = turn((x) => {
      put(x, hire(x, 'dynasty', 0), 'warrior', 'c1', 4);
      put(x, 1, 'warrior', 'c2');
    });
    use(s, 'dynasty', 'act').answer('move:c1:c2');
    expect(at(s, H, 'c2')).toBe(4);
    expect(s.options()).toEqual(['battle:c2:1']);
    const alone = turn((x) => put(x, hire(x, 'dynasty', 0), 'warrior', 'c1', 4));
    use(alone, 'dynasty', 'act').answer('move:c1:c5');
    expect(alone.find('battleStarted')).toEqual([]);
    expect(alone.asked).toEqual(['0 turn.action']);
  });
  test('where they do not, they battle twice', () => {
    const s = turn((x) => {
      put(x, hire(x, 'dynasty', 0), 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c1', 9);
      loadDice(x, 0, 0);
    });
    use(s, 'dynasty', 'act').answer('battle:c1:1');
    expect(s.asked).toEqual(['0 hirelings.battle']);
    s.answer('battle:c1:1');
    expect(s.find('battleStarted')).toHaveLength(2);
  });
  test('the Nobles win ties for rule, and give a point for every three clearings ruled', () => {
    const s = turn(
      (x) => {
        hire(x, 'nobles', 0);
        for (const c of ['c1', 'c2', 'c3', 'c5', 'c9', 'c10', 'c12']) put(x, 0, 'warrior', c);
        put(x, 1, 'warrior', 'c1');
      },
      'birdsong',
      ['marquise', 'alliance'],
    );
    expect(doesRule(s.g, 0, 'c1')).toBe(true);
    expect(s.find('scored')).toMatchObject([{ seat: 0, points: 2, reason: 'the Bluebird Nobles' }]);
  });
});

describe('Riverfolk Flotilla and Otter Divers', () => {
  test('everyone with pieces there draws, then it must move along the river, and may battle', () => {
    const s = turn((x) => {
      put(x, hire(x, 'flotilla', 0), 'pawn', 'c4');
      put(x, 1, 'warrior', 'c4');
      put(x, 1, 'warrior', 'c7', 5);
    }, 'birdsong');
    expect(s.find('cardMoved')).toMatchObject([{ to: { zone: 'hand', seat: 1 } }]);
    expect(s.options()).toEqual(['sail:c2', 'sail:c7']);
    s.answer('sail:c7');
    expect(pawnAt(s, H)).toBe('c7');
    expect(s.options()).toEqual(['battle:c7:1', 'done']);
    expect(s.decision().options[0]?.battle?.rolled.attacker).toBe(3);
  });
  test('it cannot be battled, takes no hits and rolls up to three', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        put(x, hire(x, 'flotilla', 0), 'pawn', 'c7');
        put(x, 1, 'warrior', 'c7', 5);
        loadDice(x, 3, 3);
      },
      (c) => startBattle(c, H, 1, 'c7'),
      autumnWorld,
    );
    expect(at(s, 1, 'c7')).toBe(2);
    expect(pawnAt(s, H)).toBe('c7');
    const theirs = turn((x) => {
      put(x, hire(x, 'flotilla', 1), 'pawn', 'c7');
      put(x, 0, 'warrior', 'c7', 5);
    });
    expect(theirs.options().filter((o) => o.startsWith('battle:'))).toEqual([]);
  });
  test('with the Divers, a move to or from the river needs no rule', () => {
    const moves = (from: ClearingId, id: HirelingId = 'divers') =>
      turn((x) => {
        hire(x, id, 0);
        put(x, 0, 'warrior', from);
        for (const c of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']) put(x, 1, 'warrior', c, 3);
      })
        .options()
        .filter((o) => o.startsWith(`move:${from}:`));
    expect(moves('c4')).toEqual(['move:c4:c1', 'move:c4:c3', 'move:c4:c6']);
    // The Eyrie rule both ends, and only c2 is on the river.
    expect(moves('c1')).toEqual(['move:c1:c2', 'move:c1:c4']);
    expect(moves('c4', 'sentries')).toEqual([]);
  });
});

describe('Warm Sun Prophets and Lizard Envoys', () => {
  test('at the start there is one in each clearing with a ruin', () => {
    const s = still((x) => {
      const seat = hire(x, 'prophets', null);
      x.stack.push({ id: 1, kind: 'prophets.setup', step: 'start', data: { seat, by: 1 } });
    });
    expect(['c4', 'c6', 'c7', 'c8'].map((c) => at(s, H, c))).toEqual([1, 1, 1, 1]);
    expect(total(s, H)).toBe(4);
  });
  const preach = (arrange: Arrange) =>
    use(
      turn((x) => {
        put(x, hire(x, 'prophets', 0), 'warrior', 'c7');
        arrange(x);
      }),
      'prophets',
      'preach',
    );
  test('they force anyone to battle, and that player scores', () => {
    const s = preach((x) => {
      put(x, 1, 'warrior', 'c7', 3);
      put(x, 0, 'sawmill', 'c7');
      loadDice(x, 1, 1);
    });
    expect(s.options()).toContain('preach:1:battle:c7:0');
    expect(s.decision().prompt).toBe('Make {player 1} battle at a Prophet, or move away from there.');
    s.answer('preach:1:battle:c7:0');
    expect(s.find('battleStarted')).toMatchObject([{ attacker: 1, defender: 0 }]);
    expect(at(s, 1, 'c7')).toBe(3);
    expect(s.find('scored')).toMatchObject([{ seat: 1, points: 1 }]);
  });
  test('or to move everyone they can, where they battle if the controller wants', () => {
    const s = preach((x) => {
      put(x, 1, 'warrior', 'c7', 4);
      put(x, 1, 'roost', 'c7');
      put(x, 0, 'warrior', 'c8');
    });
    s.answer('march:c7:1:c8');
    expect([at(s, 1, 'c7'), at(s, 1, 'c8')]).toEqual([0, 4]);
    expect(s.asked).toEqual(['0 hirelings.battle']);
    expect(s.options()).toEqual(['preach:1:battle:c8:0', 'done']);
  });
  test('whoever controls them can only choose themselves, and is spoken to', () => {
    const s = preach((x) => {
      put(x, 0, 'warrior', 'c7');
      put(x, 1, 'roost', 'c7');
    });
    expect(s.decision().prompt).toBe('Battle with your own pieces at a Prophet, or move them away.');
    expect(s.decision().options.find((o) => o.battle)?.label).toBe('Attack');
  });
  test('law 1.5.5: nobody is forced to a move that they could not make', () => {
    const s = preach((x) => {
      put(x, 1, 'warrior', 'c7');
      put(x, 0, 'warrior', 'c7', 3);
      put(x, 0, 'warrior', 'c8', 3);
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 0, 'warrior', 'c12', 3);
    });
    expect(s.options().filter((o) => o.startsWith('march:c7:1:'))).toEqual([]);
  });
  const envoys = (...discard: string[]) =>
    usable(
      turn((x) => {
        hire(x, 'envoys', 0);
        x.discard = discard;
      }, 'birdsong'),
      'envoys',
    );
  test('Envoys take one of the most common suit from the top five, no ambush, and birds are birds', () => {
    expect(
      envoys('ambush-mouse-1', 'birdy-bindle-bird-1', 'root-tea-fox-1', 'travel-gear-fox-1', 'ambush-fox-1'),
    ).toEqual(['root-tea-fox-1', 'travel-gear-fox-1']);
    // The oldest of the six doesn't count.
    expect(
      envoys(
        'travel-gear-fox-1',
        'root-tea-fox-1',
        'root-tea-rabbit-1',
        'root-tea-mouse-1',
        'birdy-bindle-bird-1',
        'crossbow-bird-1',
      ),
    ).toEqual(['birdy-bindle-bird-1', 'crossbow-bird-1']);
  });
});

describe('Corvid Spies and Raven Sentries', () => {
  test('two are placed at enemies, and then they battle everywhere or steal in one clearing', () => {
    const s = turn((x) => {
      hire(x, 'spies', 0);
      put(x, 1, 'warrior', 'c3', 2);
      put(x, 1, 'warrior', 'c5', 2);
      deal(x, 1, 'ambush-fox-1');
      loadDice(x, 0, 0);
    });
    use(s, 'spies', 'act');
    expect(s.options()).toEqual(['place:c3', 'place:c5']);
    s.answer('place:c3').answer('place:c5');
    expect(s.options()).toEqual(['battle', 'steal:c3', 'steal:c5']);
    s.answer('steal:c5');
    expect(s.state.hands).toEqual([['ambush-fox-1'], []]);
  });
  test('the second goes to the same suit when they are set up', () => {
    const s = still((x) => {
      const seat = hire(x, 'spies', null);
      x.stack.push({ id: 1, kind: 'spies.setup', step: 'start', data: { seat, by: 1 } });
    });
    s.answer('place:c1');
    expect(s.asked).toEqual(['1 hirelings.place']);
    expect(s.options().toSorted()).toEqual(['place:c10', 'place:c6', 'place:c8']);
  });
  test('Sentries deal an extra hit where their controller has a building or a token', () => {
    const lost = (building: boolean) => {
      const s = new Scene(
        ['marquise', 'eyrie'],
        (x) => {
          hire(x, 'sentries', 0);
          put(x, 0, 'warrior', 'c7', 3);
          if (building) put(x, 0, 'sawmill', 'c7');
          put(x, 1, 'warrior', 'c7', 5);
          loadDice(x, 1, 1);
        },
        (c) => startBattle(c, 0, 1, 'c7'),
        autumnWorld,
      );
      return 5 - at(s, 1, 'c7');
    };
    expect([lost(false), lost(true)]).toEqual([1, 2]);
  });
});

describe('Flame Bearers and Rat Smugglers', () => {
  test('each removes an enemy piece where it is, warriors first, and one more comes near them', () => {
    const s = turn((x) => {
      put(x, hire(x, 'bearers', 0), 'warrior', 'c7', 2);
      put(x, 1, 'warrior', 'c7');
      put(x, 1, 'roost', 'c7');
      put(x, 0, 'sawmill', 'c7');
    }, 'birdsong');
    expect(s.find('piecesRemoved').flatMap((e) => e.pieces.map((p) => p.name))).toEqual(['warrior', 'roost']);
    expect(s.find('scored')).toEqual([]);
    expect(s.options().toSorted()).toEqual(['place:c12', 'place:c6', 'place:c7', 'place:c8']);
    s.answer('place:c12');
    expect(at(s, H, 'c12')).toBe(1);
  });
  test('with none left, two come anywhere', () => {
    const s = turn((x) => void hire(x, 'bearers', 0), 'birdsong');
    expect(s.options()).toHaveLength(12);
    s.answer('place:c1').answer('place:c1');
    expect(at(s, H, 'c1')).toBe(2);
  });
  test('with the Smugglers, an item card is a move or a battle, any number of times', () => {
    const s = turn((x) => {
      hire(x, 'smugglers', 0);
      put(x, 0, 'warrior', 'c1', 2);
      deal(x, 0, 'root-tea-fox-1', 'travel-gear-fox-1', 'ambush-fox-1');
    });
    expect(usable(s, 'smugglers')).toEqual(['move:root-tea-fox-1', 'move:travel-gear-fox-1']);
    use(s, 'smugglers', 'move:root-tea-fox-1');
    s.answer('back');
    expect(s.state.discard).toEqual([]);
    use(s, 'smugglers', 'move:root-tea-fox-1').answer('move:c1:c2', 1);
    expect(s.state.discard).toEqual(['root-tea-fox-1']);
    expect(usable(s, 'smugglers')).toEqual(['move:travel-gear-fox-1']);
  });
});

describe('Vault Keepers and Badger Bodyguards', () => {
  test('a vault next to one, and then battles or a warrior at each', () => {
    const s = turn((x) => {
      put(x, hire(x, 'vaults', 0), 'vault', 'c7');
      put(x, H, 'warrior', 'c7');
      put(x, 1, 'warrior', 'c7');
    });
    use(s, 'vaults', 'act');
    expect(s.options()).toEqual(expect.arrayContaining(['place:c7', 'place:c6', 'done']));
    expect(s.options()).not.toContain('place:c1');
    s.answer('place:c6');
    expect(s.options()).toEqual(['battle', 'grow', 'done']);
    s.answer('grow');
    expect([at(s, H, 'c7'), at(s, H, 'c6')]).toEqual([2, 1]);
  });
  test('with nobody to battle, only the warriors are asked about', () => {
    const s = turn((x) => put(x, hire(x, 'vaults', 0), 'vault', 'c7'));
    use(s, 'vaults', 'act').answer('done');
    expect(s.options()).toEqual(['grow', 'done']);
    expect(s.decision().prompt).toBe('Place a Keeper warrior at each vault?');
  });
  test('with no vault left, one comes anywhere with a warrior', () => {
    const s = turn((x) => void hire(x, 'vaults', 0));
    use(s, 'vaults', 'act');
    s.answer('place:c1');
    expect(s.state.board.c1).toMatchObject({ warriors: { [H]: 1 }, buildings: [{ seat: H, name: 'vault' }] });
  });
  test('Bodyguards take the first hit of every battle', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        hire(x, 'bodyguards', 0);
        put(x, 0, 'warrior', 'c7', 3);
        put(x, 1, 'warrior', 'c7', 3);
        loadDice(x, 2, 2);
      },
      (c) => startBattle(c, 0, 1, 'c7'),
      autumnWorld,
    );
    expect([at(s, 0, 'c7'), at(s, 1, 'c7')]).toEqual([2, 1]);
  });
});

describe('Popular Band and Street Band', () => {
  test('enemies cannot go on from where a Band plays in the turn in which they came', () => {
    const s = turn((x) => {
      put(x, hire(x, 'band', 1), 'warrior', 'c2');
      put(x, 0, 'warrior', 'c1', 2);
    });
    s.answer('move:c1:c2', 1);
    expect(s.options().filter((o) => o.startsWith('move:c2:'))).toEqual([]);
    expect(s.options()).toContain('move:c1:c5');
  });
  test('it draws one warrior of anyone out of each clearing next to it, and grows', () => {
    const s = turn((x) => {
      put(x, hire(x, 'band', 0), 'warrior', 'c2');
      put(x, 1, 'warrior', 'c1', 2);
      put(x, 0, 'warrior', 'c3');
    });
    use(s, 'band', 'play:c2');
    expect(s.options()).toEqual(['draw:c1:1', 'draw:c3:0', 'done']);
    s.answer('draw:c1:1');
    expect(s.options()).toEqual(['draw:c3:0', 'done']);
    s.answer('done').answer('place:c9');
    expect([at(s, 1, 'c2'), at(s, H, 'c9')]).toEqual([1, 1]);
  });
  test('the Street Band only grows', () => {
    const s = turn((x) => void hire(x, 'streetband', 0));
    use(s, 'streetband', 'grow').answer('place:c6');
    expect(at(s, H, 'c6')).toBe(1);
  });
});

describe('Furious and Stoic Protector', () => {
  test('must move, then removes a warrior of every player there, but none of a hireling', () => {
    const s = turn((x) => {
      put(x, hire(x, 'protector', 0), 'pawn', 'c1');
      put(x, hire(x, 'patrol', 1), 'warrior', 'c2');
      put(x, 0, 'warrior', 'c2', 2);
      put(x, 1, 'warrior', 'c2', 2);
    }, 'birdsong');
    expect(s.options()).toEqual(['walk:c2', 'walk:c4', 'walk:c5']);
    s.answer('walk:c2');
    expect([0, 1, 2, 3].map((x) => at(s, x, 'c2'))).toEqual([1, 1, 0, 1]);
    expect(pawnAt(s, 2)).toBe('c2');
  });
  test('enemies cannot place anything at the Furious Protector', () => {
    const places = (controller: Seat | null) => {
      const s = still((x) => put(x, hire(x, 'protector', controller), 'pawn', 'c1'));
      return [0, 1].map((seat) => canPlace(s.g, seat, 'warrior', 'c1'));
    };
    expect([places(0), places(1), places(null)]).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
  });
  test('nor do factions start where the Furious Protector stands, or get a warrior there', () => {
    const s = still((x) => {
      put(x, hire(x, 'protector', null), 'pawn', 'c1');
      x.stack.push({ id: 1, kind: 'marquise.setup', step: 'start', data: { seat: 0 } });
    });
    expect(s.options()).toEqual(['keep:c12', 'keep:c3', 'keep:c9']);
    s.answer('keep:c3');
    expect([at(s, 0, 'c1'), at(s, 0, 'c9'), total(s, 0)]).toEqual([0, 0, 10]);
  });
  test('nobody can battle or remove the pieces of the controller at the Stoic Protector', () => {
    const attacks = (controller: Seat) =>
      turn((x) => {
        put(x, hire(x, 'stoic', controller), 'pawn', 'c1');
        put(x, 1, 'warrior', 'c1');
        put(x, 0, 'warrior', 'c1');
      })
        .options()
        .filter((o) => o.startsWith('battle:'));
    expect(attacks(1)).toEqual([]);
    expect(attacks(0)).toEqual(['battle:c1:1']);
    const bearers = turn((x) => {
      put(x, hire(x, 'bearers', 0), 'warrior', 'c1');
      put(x, hire(x, 'stoic', 1), 'pawn', 'c1');
      put(x, 1, 'warrior', 'c1');
    }, 'birdsong');
    expect(at(bearers, 1, 'c1')).toBe(1);
  });
  test('not even by the hits of a battle that the controller begins there', () => {
    const s = turn((x) => {
      put(x, hire(x, 'stoic', 0), 'pawn', 'c1');
      put(x, 0, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c1', 3);
      loadDice(x, 2, 2);
    });
    s.answer('battle:c1:1');
    while (s.state.stack.some((f) => f.kind === 'battle')) s.answer(s.options()[0] as string);
    expect([at(s, 0, 'c1'), at(s, 1, 'c1')]).toEqual([3, 1]);
  });
  test('nor by the hits of whoever hired the Riverfolk who control it', () => {
    const s = turn(
      (x) => {
        put(x, hire(x, 'stoic', 2), 'pawn', 'c1');
        put(x, 0, 'warrior', 'c1', 1);
        put(x, 2, 'warrior', 'c1', 3);
        put(x, 1, 'warrior', 'c1', 4);
        Object.assign(x.seats[2]?.own as object, {
          hired: { by: 0, turn: x.turn.number, services: ['mercenaries'] },
        });
        loadDice(x, 3, 2);
      },
      'daylight',
      ['marquise', 'eyrie', 'riverfolk'],
    );
    s.answer('battle:c1:1');
    while (s.state.stack.some((f) => f.kind === 'battle')) s.answer(s.options()[0] as string);
    expect([at(s, 0, 'c1'), at(s, 1, 'c1'), at(s, 2, 'c1')]).toEqual([0, 1, 3]);
  });
  test('law 1.5.4: the Marquise places fewer buildings where it leaves too little room', () => {
    const s = still((x) => {
      put(x, hire(x, 'protector', null), 'pawn', 'c5');
      put(x, 0, 'keep', 'c1');
      for (const c of ['c1', 'c2', 'c4'])
        for (const name of ['base', 'roost'])
          x.board[c]?.buildings.push({ seat: 1, name }, { seat: 1, name });
      x.stack.push({ id: 1, kind: 'marquise.setup', step: 'ask', data: { seat: 0 } });
    });
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 16.4.2.2: nobody draws where a hireling without a controller rules', () => {
    const s = turn(
      (x) => {
        put(x, hire(x, 'patrol', null), 'warrior', 'c1', 3);
        x.board.c1?.tokens.push({ seat: 0, name: 'militant' });
      },
      'birdsong',
      ['diaspora', 'corvid'],
    );
    s.answer('reconcile:c1');
    expect(s.state.hands.map((h) => h.length)).toEqual([0, 0]);
  });
});

describe('Spring Uprising and Rabbit Scouts', () => {
  const suitOf = (s: Scene, where: ClearingId) => suitsOf(s.g, where)[0];
  const revolt = (arrange: Arrange = () => {}) =>
    turn((x) => {
      hire(x, 'uprising', 0);
      arrange(x);
    }, 'birdsong');
  test('the die says where: a warrior goes for all enemies there, or one more comes', () => {
    const s = revolt((x) => {
      for (const c of ['c1', 'c2', 'c5'] as const) {
        put(x, H, 'warrior', c);
        put(x, 1, 'warrior', c, 2);
        put(x, 1, 'roost', c);
        put(x, 0, 'warrior', c);
      }
    });
    const suit = s.find('faction').map((e) => (e.event as { suit?: string }).suit)[0];
    expect(s.decision()).toMatchObject({ seat: 0, as: H, kind: 'uprising.act' });
    for (const o of s.options()) expect(suitOf(s, o.split(':')[1] as string)).toBe(suit);
    const revolts = s.options().filter((o) => o.startsWith('revolt:'));
    expect(revolts).toHaveLength(1);
    expect(s.decision().options.find((o) => o.id === revolts[0])?.note).toBe('removes 3 pieces');
    s.answer(revolts[0] as string);
    const where = revolts[0]?.split(':')[1] as string;
    expect([at(s, 0, where), at(s, 1, where), at(s, H, where)]).toEqual([1, 0, 0]);
    expect(s.state.board[where]?.buildings).toEqual([]);
    expect(s.find('scored')).toEqual([]);
  });
  test('two rolls set them up, and each brings one', () => {
    const s = still((x) => {
      const seat = hire(x, 'uprising', null);
      x.stack.push({ id: 1, kind: 'uprising.setup', step: 'start', data: { seat, by: 1 } });
    });
    expect(s.asked).toEqual(['1 hirelings.place']);
    s.answer(s.options()[0] as string);
    s.answer(s.options()[0] as string);
    expect(s.find('faction')).toHaveLength(2);
    expect(total(s, H)).toBe(2);
  });
  const attack = (...cards: string[]) =>
    turn((x) => {
      put(x, hire(x, 'uprising', 1), 'warrior', 'c1');
      put(x, 0, 'warrior', 'c1', 3);
      deal(x, 0, ...cards);
    });
  test('whoever battles them spends a card of the clearing first', () => {
    expect(attack('ambush-mouse-1').options()).not.toContain('battle:c1:2');
    const s = attack('ambush-mouse-1', 'root-tea-fox-1').answer('battle:c1:2');
    expect(s.asked).toEqual(['0 battle.toll']);
    expect(s.options()).toEqual(['toll:root-tea-fox-1']);
    s.answer('toll:root-tea-fox-1');
    expect(s.state.discard).toContain('root-tea-fox-1');
    expect(s.find('battleStarted')).toHaveLength(1);
  });
  test('somebody who is made to battle them and has no such card does not', () => {
    const s = turn((x) => {
      put(x, hire(x, 'prophets', 0), 'warrior', 'c1');
      put(x, hire(x, 'uprising', 0), 'warrior', 'c1');
      put(x, 1, 'warrior', 'c1');
      deal(x, 1, 'ambush-mouse-1');
    });
    use(s, 'prophets', s.options().some((o) => o.endsWith(':act')) ? 'act' : 'preach');
    s.answer('preach:1:battle:c1:3');
    expect(s.asked).toEqual(['1 battle.toll']);
    expect(s.options()).toEqual(['decline']);
    s.answer('decline');
    expect(s.find('battleStarted')).toEqual([]);
  });
  const defended = (...cards: string[]) =>
    new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        hire(x, 'scouts', 1);
        put(x, 0, 'warrior', 'c1', 4);
        put(x, 1, 'warrior', 'c1', 4);
        deal(x, 1, ...cards);
        loadDice(x, 0, 3);
      },
      (c) => startBattle(c, 0, 1, 'c1'),
      autumnWorld,
    );
  test('a card for the Scouts gives the defender the higher roll', () => {
    const s = defended('root-tea-fox-1').answer('decline');
    expect(s.asked).toEqual(['1 battle.effect']);
    s.answer(s.options()[0] as string);
    expect(s.state.discard).toContain('root-tea-fox-1');
    expect([at(s, 0, 'c1'), at(s, 1, 'c1')]).toEqual([1, 4]);
  });
  test('without one that fits they are asked all the same', () => {
    const s = defended('ambush-mouse-1').answer('decline');
    expect(s.asked).toEqual(['1 battle.effect']);
    expect(s.decision().unavailable).toHaveLength(1);
    s.answer('done');
    expect([at(s, 0, 'c1'), at(s, 1, 'c1')]).toEqual([4, 1]);
    expect(defended().asked).toEqual(['0 idle']);
  });
});

describe('Prosperous and Struggling Farmers', () => {
  test('whoever rules a farm draws a card and places a farm where the fewest warriors are', () => {
    const s = turn((x) => {
      put(x, hire(x, 'farmers', 0), 'farm', 'c1');
      put(x, H, 'warrior', 'c1');
      for (const c of ['c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11'] as const)
        put(x, 1, 'warrior', c);
    });
    use(s, 'farmers', 'act');
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.state.board.c12?.buildings).toEqual([{ seat: H, name: 'farm' }]);
    expect(s.options()).toEqual(['grow']);
    s.answer('grow');
    expect([at(s, H, 'c1'), at(s, H, 'c12')]).toEqual([2, 1]);
  });
  test('law 1.5.4: without room for a farm, the Farmer comes alone', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        hire(x, 'farmers', 1);
        put(x, 1, 'warrior', 'c1');
        for (const { buildings } of [x.board.c1 as { buildings: { seat: number; name: string }[] }])
          buildings.push({ seat: 0, name: 'sawmill' });
      },
      (c) => c.push('farmers.hired', 'start', { seat: H, from: 0 }),
      autumnWorld,
    );
    expect([at(s, H, 'c1'), s.state.board.c1?.buildings.length]).toEqual([1, 1]);
  });
  test('nobody scores for removing farms', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => put(x, hire(x, 'farmers', 1), 'farm', 'c1'),
      (c) =>
        removePieces(c, 'effect', [{ seat: H, kind: 'building', name: 'farm', count: 1, at: 'c1', by: 0 }]),
      autumnWorld,
    );
    expect(s.find('scored')).toEqual([]);
  });
  test('the Struggling Farmers keep only what their former controller rules', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        hire(x, 'struggling', 1);
        for (const c of ['c1', 'c2'] as const) {
          put(x, H, 'farm', c);
          put(x, H, 'warrior', c);
        }
        put(x, 0, 'warrior', 'c1', 3);
      },
      (c) => c.push('struggling.hired', 'start', { seat: H, from: 0 }),
      autumnWorld,
    );
    expect(Object.entries(s.state.board).filter(([, c]) => c.buildings.length > 0)).toHaveLength(1);
    expect([at(s, H, 'c1'), at(s, H, 'c2')]).toEqual([1, 0]);
  });
  test('and settle where you rule: both pieces bring a card', () => {
    const s = turn((x) => {
      hire(x, 'struggling', 0);
      put(x, 0, 'warrior', 'c1');
    });
    expect(usable(s, 'struggling')).toEqual(['settle:c1']);
    use(s, 'struggling', 'settle:c1');
    expect(s.state.board.c1?.buildings).toEqual([{ seat: H, name: 'farm' }]);
    expect(s.state.hands[0]).toHaveLength(1);
  });
});

describe('Sunny Advocates and Bat Messengers', () => {
  test('in each clearing of the suit an enemy warrior becomes yours, and one more of them comes', () => {
    const s = turn((x) => {
      hire(x, 'advocates', 0);
      put(x, H, 'warrior', 'c1');
      put(x, 1, 'warrior', 'c1', 2);
      put(x, 0, 'warrior', 'c5');
      put(x, 0, 'warrior', 'c7');
    });
    use(s, 'advocates', 'act');
    expect(s.options()).toEqual(['fox', 'mouse', 'rabbit']);
    s.answer('fox');
    expect([at(s, 0, 'c1'), at(s, 1, 'c1')]).toEqual([1, 1]);
    expect(s.options()).toEqual(['place:c5', 'place:c7']);
    s.answer('place:c7');
    expect(at(s, H, 'c7')).toBe(1);
  });
  test('with two enemies there, you choose', () => {
    const s = turn(
      (x) => {
        const seat = hire(x, 'advocates', 0);
        put(x, seat, 'warrior', 'c1');
        put(x, 1, 'warrior', 'c1');
        put(x, 2, 'warrior', 'c1');
      },
      'daylight',
      ['marquise', 'eyrie', 'alliance'],
    );
    use(s, 'advocates', 'act');
    s.answer('fox');
    expect(s.options()).toEqual(['replace:c1:1', 'replace:c1:2']);
    s.answer('replace:c1:2');
    expect([at(s, 0, 'c1'), at(s, 1, 'c1'), at(s, 2, 'c1')]).toEqual([1, 1, 0]);
  });
  test('law 1.5.4: with too few warriors, you choose where they go', () => {
    const s = turn((x) => {
      hire(x, 'advocates', 0);
      for (const c of ['c1', 'c6', 'c8'] as const) {
        put(x, H, 'warrior', c);
        put(x, 1, 'warrior', c);
      }
      put(x, 0, 'warrior', 'c9', 24);
    });
    use(s, 'advocates', 'act');
    s.answer('fox');
    expect(s.options()).toEqual(['replace:c1:1', 'replace:c6:1', 'replace:c8:1']);
    s.answer('replace:c8:1');
    expect([at(s, 0, 'c1'), at(s, 0, 'c6'), at(s, 0, 'c8')]).toEqual([0, 0, 1]);
  });
  test('the Messengers bring a warrior to each building of your own', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => void hire(x, 'messengers', 0),
      (c) => {
        placePieces(c, 0, 'sawmill', 'c5');
        placePieces(c, 1, 'roost', 'c5');
      },
      autumnWorld,
    );
    expect(s.options()).toEqual(['place:c5', 'done']);
    s.answer('place:c5');
    expect(at(s, 0, 'c5')).toBe(1);
    expect(s.asked).toEqual(['0 idle']);
  });
});

describe('River Roamers and Frog Tinkers', () => {
  test('craft with the lilypads, then battle at each', () => {
    const s = turn((x) => {
      hire(x, 'roamers', 0);
      put(x, H, 'lilypad', RIVER);
      put(x, H, 'warrior', RIVER, 2);
      put(x, 1, 'warrior', RIVER);
      deal(x, 0, 'root-tea-fox-1');
    });
    use(s, 'roamers', 'act');
    expect(s.asked).toEqual(['0 roamers.craft']);
    s.answer(s.options().at(-1) as string);
    expect(s.options()).toContain('battle');
    s.answer('battle').answer(`battle:${RIVER}:1`);
    expect(s.find('battleStarted')).toMatchObject([{ attacker: H, defender: 1 }]);
  });
  test('or place two in a river clearing, with a lilypad', () => {
    const s = turn((x) => void hire(x, 'roamers', 0));
    use(s, 'roamers', 'act');
    s.answer(`settle:${RIVER}`);
    expect(at(s, H, RIVER)).toBe(2);
    expect(s.state.board[RIVER]?.tokens).toEqual([{ seat: H, name: 'lilypad' }]);
  });
  test("the Tinkers' card lies open, pays for crafting once, and is discarded", () => {
    const drawn = turn((x) => {
      hire(x, 'tinkers', 0);
      x.deck.push(...pull(x, ['ambush-mouse-1']));
    }, 'birdsong');
    expect(drawn.view(1).hirelings?.[0]?.cards).toEqual(['ambush-mouse-1']);
    const s = turn((x) => {
      hire(x, 'tinkers', 0);
      const piles = x.hirelings?.[0]?.state.piles as Record<string, string[]>;
      piles.wares = pull(x, ['ambush-mouse-1']);
      deal(x, 0, 'root-tea-fox-1', 'root-tea-mouse-1');
    });
    const crafts = () => s.options().filter((o) => o.startsWith('craft:'));
    expect(crafts()).toHaveLength(2);
    s.answer(crafts()[0] as string);
    expect(s.state.discard.toSorted()).toEqual(['ambush-mouse-1', 'root-tea-fox-1']);
    expect(s.state.seats[0]?.items).toHaveLength(1);
    expect(crafts()).toEqual([]);
  });
});

describe('Sunward Expedition and Mole Artisans', () => {
  test('a foothold with three warriors, and then a warrior at each', () => {
    const s = turn((x) => {
      hire(x, 'expedition', 0);
      put(x, H, 'foothold', 'c1');
    });
    use(s, 'expedition', 'act');
    expect(s.options()).not.toContain('place:c1');
    expect(s.decision().options[0]?.param).toEqual({ type: 'count', min: 0, max: 3 });
    s.answer('camp:c5', 3);
    expect(at(s, H, 'c5')).toBe(3);
    s.answer('grow');
    expect([at(s, H, 'c1'), at(s, H, 'c5')]).toEqual([1, 4]);
  });
  test('fewer can come along, to keep some for the footholds', () => {
    const s = turn((x) => {
      hire(x, 'expedition', 0);
      put(x, H, 'foothold', 'c1');
    });
    use(s, 'expedition', 'act');
    s.answer('camp:c5', 1);
    expect([at(s, H, 'c5'), s.state.board.c5?.tokens.length]).toEqual([1, 1]);
  });
  test('with all three on the map, one is removed first', () => {
    const s = turn((x) => {
      hire(x, 'expedition', 0);
      for (const c of ['c1', 'c2', 'c3'] as const) put(x, H, 'foothold', c);
    });
    use(s, 'expedition', 'act');
    s.answer('remove:c2').answer('camp:c2', 3).answer('march');
    expect(s.asked).toEqual(['0 hirelings.move']);
  });
  test('the Artisans keep a crafted item card open and give it back after the Evening', () => {
    const s = turn((x) => {
      hire(x, 'artisans', 0);
      put(x, 0, 'workshop', 'c5');
      put(x, 0, 'workshop', 'c1');
      put(x, 0, 'workshop', 'c7');
      deal(x, 0, 'root-tea-fox-1');
    });
    s.answer(s.options().find((o) => o.startsWith('craft:')) as string);
    expect(s.asked).toEqual(['0 artisans.keep']);
    s.answer('keep');
    expect(s.state.seats[0]?.play).toEqual(['root-tea-fox-1']);
    expect(s.state.seats[0]?.items).toHaveLength(1);
    for (let i = 0; i < 20 && s.state.turn.seat === 0; i++)
      s.answer(s.options().find((o) => /^(end|done|evening)/.test(o)) ?? (s.options()[0] as string));
    expect(s.state.seats[0]?.play).toEqual([]);
    expect(s.state.hands[0]).toContain('root-tea-fox-1');
  });
});

test('a roll for control, and one of the uprising die, can not simply be undone', () => {
  const s = still((x) => void hire(x, 'uprising', 0)).state;
  const pips = { gold: 1, red: 1 };
  const hired = { type: 'hirelingHired', hireling: H, seat: 0, from: null, pips, count: 2 } as const;
  const rolled = { type: 'faction', seat: H, event: { type: 'rolled', suit: 'fox' } } as const;
  for (const e of [hired, rolled]) expect(revealsNothing(s, 0, [e])).toBe(false);
});

describe('Highway Bandits and Bandit Gangs', () => {
  const paths = (s: Scene) =>
    (s.state.hirelings?.[0]?.state.own as { paths: string[] } | undefined)?.paths ?? [];
  const lurk = (s: GameState, controller: Seat | null, ...on: string[]) => {
    hire(s, 'bandits', controller);
    const own = s.hirelings?.at(-1)?.state.own as { paths: string[] } | undefined;
    own?.paths.push(...on);
  };
  test('two are set up, each on a path of its own', () => {
    const s = still((x) => {
      hire(x, 'bandits', null);
      x.stack.push({ id: 1, kind: 'hirelings.setup', step: 'next', data: 0 });
    });
    const [first] = s.options();
    s.answer(first as string);
    expect(s.options()).not.toContain(first);
    s.answer(s.options()[0] as string);
    expect(paths(s)).toHaveLength(2);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('an enemy that passes one loses one of the pieces that moved', () => {
    const s = turn((x) => {
      lurk(x, 1, 'c1-c5');
      put(x, 0, 'warrior', 'c1', 5);
    });
    const o = s.decision().options.find((x) => x.to?.at === 'clearing' && x.to.clearing === 'c5');
    expect(o?.consequences?.join()).toMatch(/bandit on this path/);
    s.answer(o?.id ?? '', 3);
    expect([at(s, 0, 'c1'), at(s, 0, 'c5')]).toEqual([2, 2]);
    expect(s.find('faction').map((e) => e.event)).toEqual([{ type: 'robs', path: 'c1-c5', from: 0 }]);
    expect(paths(s)).toEqual(['c1-c5']);
  });
  test('whoever controls them passes unharmed and may place a warrior', () => {
    const s = turn((x) => {
      lurk(x, 0, 'c1-c5');
      put(x, 0, 'warrior', 'c1', 5);
    });
    const o = s.decision().options.find((x) => x.to?.at === 'clearing' && x.to.clearing === 'c5');
    s.answer(o?.id ?? '', 3);
    expect(s.asked).toEqual(['0 hirelings.place']);
    s.answer(s.options().find((x) => x.includes('c5')) ?? '');
    expect(at(s, 0, 'c5')).toBe(4);
  });
  test('a Vagabond damages an item instead', () => {
    const s = turn(
      (x) => {
        lurk(x, 1, 'c1-c5');
        x.pawns[0] = { at: 'clearing', clearing: 'c1' };
        equip(x, 0, 'boot', 'sword');
      },
      'daylight',
      ['vagabond', 'eyrie'],
    );
    const o = s.decision().options.find((x) => x.to?.at === 'clearing' && x.to.clearing === 'c5');
    s.answer(o?.id ?? '');
    expect(s.asked).toEqual(['0 bandits.rob']);
    s.answer('damage:sword');
    expect(s.state.seats[0]?.items.find((x) => x.id === 'sword')?.damaged).toBe(true);
  });
  test('with all four on the map, one is taken away first', () => {
    const s = turn((x) => {
      lurk(x, 0, 'c1-c5', 'c1-c9', 'c1-c10', 'c2-c5');
      put(x, 0, 'warrior', 'c1');
    });
    const before = paths(s);
    use(s, 'bandits', 'place');
    expect(s.asked).toEqual(usable(s, 'bandits').length ? [] : ['0 bandits.remove']);
    s.answer(`takeBandit:${before[3]}`);
    expect(s.asked).toEqual(['0 bandits.place']);
    s.answer(s.options()[0] as string);
    expect(paths(s)).toHaveLength(4);
  });
  test('law 9.2.2: a Vagabond has no warrior to join the Gangs', () => {
    const s = turn(
      (x) => {
        hire(x, 'gangs', 0);
        put(x, H, 'warrior', 'c1');
        x.pawns[0] = { at: 'clearing', clearing: 'c1' };
      },
      'daylight',
      ['vagabond', 'eyrie'],
    );
    expect(usable(s, 'gangs')).toEqual(['gather:c1']);
  });
  test('the Gangs fight nobody beside their controller, and bring a warrior to each of theirs', () => {
    const s = turn((x) => {
      hire(x, 'gangs', 0);
      put(x, H, 'warrior', 'c1');
      put(x, 0, 'warrior', 'c5');
    });
    expect(usable(s, 'gangs')).toEqual(['join', 'gather:c5']);
    use(s, 'gangs', 'join');
    expect(at(s, 0, 'c1')).toBe(1);
    expect(usable(s, 'gangs')).toEqual([]);
  });
  test('two Gangs warriors in one clearing bring two', () => {
    const s = turn((x) => {
      hire(x, 'gangs', 0);
      put(x, H, 'warrior', 'c1', 2);
    });
    use(s, 'gangs', 'join');
    expect(at(s, 0, 'c1')).toBe(2);
  });
});

describe('The Exile and The Brigand', () => {
  const lair = (s: GameState, controller: Seat | null, forest = 'f1') => {
    hire(s, 'exile', controller);
    s.pawns[H] = { at: 'forest', forest };
    s.hirelings?.at(-1)?.state.items.push(
      ...[1, 2, 3].map((n) => ({
        id: `club-${n}`,
        item: 'club' as const,
        exhausted: false,
        damaged: false,
      })),
    );
  };
  const items = (s: Scene) => s.state.hirelings?.[0]?.state.items ?? [];
  const tired = (s: Scene) => items(s).filter((x) => x.exhausted).length;
  const NEXT = 'c1';
  const forestAt = (s: GameState) => {
    const { forests } = mapFor(s.setup.map, s.terrain);
    return forests.find((f) => f.clearings.includes(NEXT))?.id ?? '';
  };
  test('it comes to any forest with three Clubs', () => {
    const s = still((x) => {
      hire(x, 'exile', null);
      x.stack.push({ id: 1, kind: 'hirelings.setup', step: 'next', data: 0 });
    });
    s.answer(s.options()[0] as string);
    expect(s.state.pawns[H]?.at).toBe('forest');
    expect(items(s).map((x) => x.item)).toEqual(['club', 'club', 'club']);
  });
  test('it moves for one item and battles for two, and then all are ready again', () => {
    const s = turn((x) => {
      lair(x, 0, forestAt(x));
      put(x, 1, 'warrior', NEXT, 4);
      loadDice(x, 3, 0);
    });
    use(s, 'exile', 'act');
    s.answer(s.options().find((o) => o.startsWith('battle')) as string);
    while (s.asked[0] !== '0 exile.act') s.answer(s.options()[0] as string);
    expect(at(s, 1, NEXT)).toBe(1);
    expect(s.state.seats[0]?.score ?? 0).toBe(0);
    expect(tired(s)).toBe(2);
    expect(s.options().some((o) => o.startsWith('battle'))).toBe(false);
    s.answer(s.options().find((o) => o.startsWith('move')) as string);
    expect(tired(s)).toBe(0);
    expect(usable(s, 'exile')).toEqual([]);
  });
  test('a hit exhausts an item, and removes one when none is ready', () => {
    const s = turn((x) => {
      lair(x, 0, forestAt(x));
      put(x, 1, 'warrior', NEXT, 4);
      loadDice(x, 2, 2);
    });
    use(s, 'exile', 'act');
    s.answer(s.options().find((o) => o.startsWith('battle')) as string);
    while (s.state.stack.some((f) => f.kind === 'battle')) s.answer(s.options()[0] as string);
    expect(items(s)).toHaveLength(2);
  });
  test('anyone near it may give it a crafted item for a card and a point', () => {
    const s = turn((x) => {
      lair(x, 1, forestAt(x));
      put(x, 0, 'warrior', NEXT);
      equip(x, 0, 'boot');
    });
    s.answer(`aid:${H}:boot`);
    expect(items(s).map((x) => x.item)).toEqual(['club', 'club', 'club', 'boot']);
    expect(s.state.seats[0]?.items).toEqual([]);
    expect(s.state.hands[0]).toHaveLength(1);
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('the Brigand takes from a ruin, and robs somebody for a crafted item', () => {
    const s = turn((x) => {
      hire(x, 'brigand', 0);
      const ruin = Object.entries(x.board).find(([, c]) => c.ruin);
      if (!ruin) throw new Error('no ruin');
      ruin[1].ruin = { items: [{ id: 'ruin-boot', item: 'boot' }] };
      put(x, 0, 'warrior', ruin[0]);
      put(x, 1, 'warrior', ruin[0]);
      deal(x, 1, 'root-tea-fox-1');
    });
    use(s, 'brigand', usable(s, 'brigand')[0] ?? '');
    expect(s.state.seats[0]?.items.map((x) => x.id)).toEqual(['ruin-boot']);
    use(s, 'brigand', 'rob:ruin-boot:1');
    expect(s.state.hands[0]).toEqual(['root-tea-fox-1']);
    expect(s.find('faction').at(-1)?.event).toEqual({ type: 'robs', by: 0, item: 'boot', from: 1 });
    expect(s.state.seats[0]?.items[0]?.exhausted).toBe(true);
    expect(usable(s, 'brigand')).toEqual([]);
  });
});
