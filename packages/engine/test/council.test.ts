import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type { CardId, ClearingId, CouncilSummary, FactionId, GameState, Phase, Seat } from '../src/index.ts';
import { movePieces, removeAllEnemies, removePieces, startBattle, warriorsAt } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, deal, loadDice, pull, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. */
type Arrange = (s: GameState) => void;

/** From the start of a phase of one player's turn. The Council sits in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], turn: Seat = 0) =>
  new Scene(
    ['council', ...others],
    (s) => {
      s.turn.seat = turn;
      s.turn.phase = phase;
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
/** Straight into a battle in c6. */
const fight = (arrange: Arrange, attacker: Seat, defender: Seat, others: FactionId[]) =>
  new Scene(
    ['council', ...others],
    (s) => {
      s.turn.seat = attacker;
      arrange(s);
    },
    (c) => startBattle(c, attacker, defender, 'c6'),
    autumnWorld,
  );
const loyal = (s: GameState, count: number) => {
  const st = s.seats[0];
  if (!st?.boxes) throw new Error('no boxes');
  st.boxes.loyalists = { 0: count };
  st.supply.warrior = (st.supply.warrior ?? 0) - count;
};
const revealed = (s: GameState, ...cards: CardId[]) => s.seats[0]?.piles.revealed?.push(...pull(s, cards));
/** So that nobody is asked about a hand. */
const dieOf = (s: GameState, value: number) => loadDice(s, value, 0);

const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const option = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id);
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const tokens = (s: Scene, at: ClearingId) => s.state.board[at]?.tokens.map((t) => t.name);
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as CouncilSummary;
const shown = (s: Scene) => s.state.seats[0]?.piles.revealed;

const [FOX, FOX2, MOUSE, BIRD, BIRD2] = [
  'anvil-fox-1',
  'foxfolk-steel-fox-1',
  'root-tea-mouse-1',
  'armorers-bird-1',
  'sappers-bird-1',
] as const;

describe('setup', () => {
  test('law 17.3: four warriors in a corner, two anywhere else', () => {
    expect(factions.find((f) => f.id === 'council')?.pieces.warrior).toEqual({ kind: 'warrior', count: 20 });
    const s = new Scene(
      ['council', 'marquise'],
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
    // Not at the keep (6.2.2).
    expect(s.options().toSorted()).toEqual(['start:c12', 'start:c3', 'start:c9'].toSorted());
    s.answer('start:c12');
    expect(warriors(s, 'c12')).toBe(4);
    expect(s.options()).not.toContain('place:c12');
    expect(s.options()).not.toContain('place:c1');
    s.answer('place:c6');
    expect(warriors(s, 'c6')).toBe(2);
    expect(summaryOf(s)).toEqual({ left: 6, governing: 0, loyalists: 0, draw: 0, points: 0 });
  });
});

describe('law 17.4: Birdsong', () => {
  test('a card is shown when it does something, and comes back in Evening', () => {
    const s = from('birdsong', (x) => {
      deal(x, 0, FOX, MOUSE);
      put(x, 0, 'warrior', 'c6', 3);
    });
    s.answer(`reveal:${FOX}`);
    expect(s.sentTo(1)).not.toContain(FOX);
    // From a fox clearing only, but to any.
    expect(starting(s, 'move:').every((o) => o.startsWith('move:c6:'))).toBe(true);
    expect(starting(s, 'recruit:')).toEqual(['recruit:c1', 'recruit:c6', 'recruit:c8', 'recruit:c10']);
    s.answer('back');
    expect(shown(s)).toEqual([]);
    s.answer(`reveal:${FOX}`).answer('recruit:c6');
    expect(warriors(s, 'c6')).toBe(4);
    expect(shown(s)).toEqual([FOX]);
    expect(s.sentTo(1)).toContain(FOX);
    expect(starting(s, 'reveal:')).toEqual([`reveal:${MOUSE}`]);
  });
  test('law 17.2.1: a Loyalist can go back when no warriors are left', () => {
    const s = from('birdsong', (x) => {
      deal(x, 0, FOX);
      loyal(x, 2);
      put(x, 0, 'warrior', 'c5', 18);
    });
    s.answer('release').answer(`reveal:${FOX}`).answer('recruit:c6');
    expect(warriors(s, 'c6')).toBe(1);
    expect(summaryOf(s).loyalists).toBe(1);
  });
  test('law 17.4.3: a battle at an assembly costs the card', () => {
    const battle = (hasAssembly: boolean) => {
      const s = from('birdsong', (x) => {
        deal(x, 0, FOX);
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'warrior', 'c6', 1);
        if (hasAssembly) put(x, 0, 'assembly', 'c6');
      });
      return s.answer(`reveal:${FOX}`).answer('battle:c6:1');
    };
    expect(shown(battle(true))).toEqual([]);
    expect(battle(true).state.discard).toEqual([FOX]);
    expect(shown(battle(false))).toEqual([FOX]);
  });
  test('law 17.4.4: an assembly, Loyalists, and the card stays with rule', () => {
    const gather = (enemies: number) =>
      from('birdsong', (x) => {
        deal(x, 0, FOX);
        put(x, 0, 'warrior', 'c6', 1);
        put(x, 1, 'warrior', 'c6', enemies);
        loyal(x, 2);
      }).answer(`reveal:${FOX}`);
    const ruled = gather(2);
    expect(option(ruled, 'assemble:c6')?.consequences).toHaveLength(1);
    ruled.answer('assemble:c6').answer('loyalists', 2);
    expect(tokens(ruled, 'c6')).toEqual(['assembly']);
    expect(warriors(ruled, 'c6')).toBe(3);
    expect(summaryOf(ruled)).toMatchObject({ left: 5, loyalists: 0 });
    expect(shown(ruled)).toEqual([FOX]);
    const lost = gather(2).answer('assemble:c6').answer('none');
    expect(shown(lost)).toEqual([]);
    expect(lost.state.discard).toEqual([FOX]);
  });
  test('law 17.4.4: one assembly in a clearing', () => {
    const s = from('birdsong', (x) => {
      deal(x, 0, FOX);
      put(x, 0, 'assembly', 'c6');
      put(x, 0, 'governing', 'c8');
    });
    s.answer(`reveal:${FOX}`);
    expect(starting(s, 'assemble:')).toEqual(['assemble:c1', 'assemble:c10']);
  });
});

describe('law 17.5.1: sleep', () => {
  test('assemblies that enemies rule close, others do not', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'governing', 'c6');
      put(x, 1, 'warrior', 'c6', 1);
      put(x, 0, 'governing', 'c8');
      put(x, 1, 'warrior', 'c8', 1);
      put(x, 0, 'warrior', 'c8', 1);
      deal(x, 0, FOX);
    });
    expect(tokens(s, 'c6')).toEqual(['assembly']);
    expect(tokens(s, 'c8')).toEqual(['governing']);
  });
});

describe('law 17.6: Evening', () => {
  const evening = (arrange: Arrange, others?: FactionId[]) => from('evening', arrange, others);
  test('law 17.6.1: cards come back one by one', () => {
    const s = evening((x) => revealed(x, FOX, BIRD));
    expect(s.options()).toEqual([`return:${FOX}`, `return:${BIRD}`, 'all']);
    s.answer(`return:${FOX}`);
    expect(reason(s, 'agitate')).toBe('You have no assembly of its suit.');
    s.answer('nothing');
    expect(s.state.hands[0]).toEqual([FOX]);
    s.answer('all');
    expect(s.state.hands[0]).toEqual([FOX, BIRD]);
  });
  test('law 17.6.1.2: agitate spends the card', () => {
    const s = evening((x) => {
      revealed(x, FOX, FOX2);
      put(x, 0, 'assembly', 'c6');
      put(x, 0, 'assembly', 'c5');
    });
    s.answer(`return:${FOX}`);
    expect(starting(s, 'agitate:')).toEqual(['agitate:c6']);
    s.answer('agitate:c6');
    expect(s.state.discard).toEqual([FOX]);
    expect(tokens(s, 'c6')).toEqual(['governing']);
    expect(summaryOf(s).loyalists).toBe(1);
    // Also where it governs already.
    s.answer(`return:${FOX2}`).answer('agitate:c6');
    expect(tokens(s, 'c6')).toEqual(['governing']);
    expect(summaryOf(s).loyalists).toBe(2);
  });
  test('law 17.2.1: four Loyalists at most', () => {
    const s = evening((x) => {
      revealed(x, FOX);
      loyal(x, 4);
      put(x, 0, 'assembly', 'c6');
    });
    s.answer(`return:${FOX}`).answer('agitate:c6');
    expect(summaryOf(s).loyalists).toBe(4);
  });

  const empower = (die: number, own: number, enemies = 0) =>
    evening((x) => {
      revealed(x, BIRD);
      put(x, 0, 'assembly', 'c5');
      put(x, 0, 'warrior', 'c5', own);
      put(x, 1, 'warrior', 'c5', enemies);
      dieOf(x, die);
    })
      .answer(`return:${BIRD}`)
      .answer('empower:c5');
  test('law 17.6.1.3: empower for a point or for Loyalists', () => {
    const s = empower(2, 3);
    expect(warriors(s, 'c5')).toBe(1);
    expect(s.asked).toEqual(['0 council.empowered']);
    s.answer('score');
    expect(score(s)).toBe(1);
    expect(summaryOf(s).loyalists).toBe(0);
    const t = empower(2, 3).answer('gain');
    expect(score(t)).toBe(0);
    expect(summaryOf(t).loyalists).toBe(2);
    expect(t.state.hands[0]).toEqual([BIRD]);
  });
  test('law 17.6.1.3: without a choice, nobody asks', () => {
    // Nobody is left to rule.
    const all = empower(3, 2);
    expect(summaryOf(all).loyalists).toBe(2);
    expect(score(all)).toBe(0);
    // Nobody was removed.
    const none = empower(0, 1);
    expect(score(none)).toBe(1);
    expect(warriors(none, 'c5')).toBe(1);
    expect(summaryOf(empower(1, 2, 1)).loyalists).toBe(1);
  });

  test('law 17.6.2: craft with assemblies, or draw for the empty track', () => {
    const inspire = () =>
      evening((x) => {
        for (const at of ['c5', 'c7', 'c1', 'c6']) put(x, 0, 'assembly', at);
        deal(x, 0, MOUSE, FOX2);
      });
    expect(summaryOf(inspire())).toMatchObject({ left: 2, draw: 2 });
    const crafts = inspire();
    crafts.answer(starting(crafts, `craft:${MOUSE}`)[0] as string);
    expect(option(crafts, 'draw')).toBeUndefined();
    crafts.answer('end');
    expect(crafts.asked).toEqual(['0 council.adjourn']);
    const draws = inspire().answer('draw');
    expect(draws.state.hands[0]).toHaveLength(4);
    expect(draws.asked).toEqual(['0 council.adjourn']);
  });

  test('law 17.6.3 and 17.6.4: ruled assemblies govern, and score with enemy buildings or tokens', () => {
    const points = (count: number) => {
      const s = evening((x) => {
        ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].forEach((at, i) => {
          put(x, 0, 'assembly', at);
          put(x, 0, 'warrior', at, 2);
          if (i < count) put(x, 1, 'wood', at);
        });
      });
      expect(summaryOf(s).points).toBe(s.decision().options.at(-1)?.points ?? 0);
      s.answer('end');
      return score(s);
    };
    expect([0, 1, 2, 3, 4, 5, 6].map(points)).toEqual([0, 1, 2, 2, 3, 4, 4]);
  });
  test('law 17.6.3: they may remove their own, and others stay closed', () => {
    const s = evening((x) => {
      put(x, 0, 'assembly', 'c5');
      put(x, 1, 'wood', 'c5');
      put(x, 0, 'governing', 'c6');
      put(x, 1, 'wood', 'c6');
      loyal(x, 1);
    });
    s.answer('remove:c6');
    expect(summaryOf(s)).toMatchObject({ left: 5, loyalists: 1 });
    s.answer('end');
    expect(tokens(s, 'c5')).toContain('assembly');
    expect(score(s)).toBe(0);
  });
});

describe('law 17.6.1.1: banish', () => {
  const banish = (arrange: Arrange, others: FactionId[] = ['marquise']) =>
    from(
      'evening',
      (x) => {
        revealed(x, FOX);
        put(x, 0, 'assembly', 'c6');
        put(x, 0, 'warrior', 'c6', 2);
        arrange(x);
      },
      others,
    ).answer(`return:${FOX}`);
  test('hits move warriors to one clearing, whoever rules it, and do nothing else', () => {
    const s = banish((x) => {
      put(x, 1, 'warrior', 'c6', 5);
      put(x, 1, 'sawmill', 'c6');
      loadDice(x, 3, 3);
    });
    expect(option(s, 'banish:c6:1')?.battle).toMatchObject({
      rolled: { attacker: 2, defender: 0 },
      banishes: true,
    });
    s.answer('banish:c6:1');
    expect(s.asked).toEqual(['0 battle.banish']);
    const [to] = s.options();
    s.answer(to as string);
    // They ignore what the Marquise rolled.
    expect(warriors(s, 'c6')).toBe(2);
    expect(warriors(s, 'c6', 1)).toBe(3);
    expect(warriors(s, (to as string).slice(3), 1)).toBe(2);
    expect(s.find('piecesRemoved')).toEqual([]);
    expect(s.state.hands[0]).toEqual([FOX]);
  });
  test('an ambush still hurts them', () => {
    const s = banish((x) => {
      put(x, 1, 'warrior', 'c6', 1);
      deal(x, 1, 'ambush-fox-1');
      loadDice(x, 3, 3);
    });
    s.answer('banish:c6:1').answer('ambush:ambush-fox-1').answer('decline');
    expect(warriors(s, 'c6')).toBe(0);
    expect(warriors(s, 'c6', 1)).toBe(1);
  });
  test('not the warlord, and not the Vagabond', () => {
    const s = banish(
      (x) => {
        put(x, 1, 'warlord', 'c6');
        put(x, 2, 'pawn', 'c6');
      },
      ['hundreds', 'vagabond'],
    );
    expect(starting(s, 'banish:')).toEqual([]);
    const both = banish(
      (x) => {
        put(x, 1, 'warlord', 'c6');
        put(x, 1, 'warrior', 'c6', 1);
        loadDice(x, 3, 3);
      },
      ['hundreds'],
    ).answer('banish:c6:1');
    both.answer(both.options()[0] as string);
    expect(warriors(both, 'c6', 1)).toBe(1);
    expect(both.view(1).seats[1]?.champions?.[0]?.at).toEqual({ at: 'clearing', clearing: 'c6' });
  });
  test('law 8.2.6: whoever is banished pays for Outrage', () => {
    const s = banish(
      (x) => {
        put(x, 1, 'warrior', 'c6', 1);
        for (const at of ['c2', 'c3', 'c4', 'c5', 'c7', 'c10', 'c11']) put(x, 2, 'sympathy', at);
        deal(x, 1, BIRD2);
        loadDice(x, 3, 0);
      },
      ['marquise', 'alliance'],
    ).answer('banish:c6:1');
    if (s.asked[0]?.includes('ambush')) s.answer('decline');
    s.answer(s.options()[0] as string);
    expect(s.asked).toEqual(['1 alliance.outrage']);
  });
});

describe('law 17.2.3: governors', () => {
  test('nobody else crafts, places or removes there', () => {
    const s = from(
      'daylight',
      (x) => {
        put(x, 0, 'governing', 'c5');
        put(x, 1, 'workshop', 'c5');
        put(x, 1, 'recruiter', 'c5');
        put(x, 1, 'warrior', 'c5', 3);
        deal(x, 1, MOUSE);
      },
      ['marquise'],
      1,
    );
    expect(starting(s, 'craft:')).toEqual([]);
    s.answer('entreat:0:c5');
    expect(tokens(s, 'c5')).toEqual(['assembly']);
    expect(summaryOf(s).loyalists).toBe(1);
    expect(starting(s, 'craft:')).toHaveLength(1);
  });
  test('they are asked before anything happens by itself', () => {
    const s = from(
      'birdsong',
      (x) => {
        put(x, 0, 'governing', 'c5');
        put(x, 1, 'sawmill', 'c5');
        put(x, 1, 'sawmill', 'c6');
      },
      ['marquise'],
      1,
    );
    expect(s.asked).toEqual(['1 council.plea']);
    s.answer('continue');
    expect(tokens(s, 'c5')).toEqual(['governing']);
    expect(tokens(s, 'c6')).toEqual(['wood']);
  });
  test('an effect removes nothing there, not even theirs', () => {
    const s = new Scene(
      ['council', 'marquise', 'eyrie'],
      (x) => {
        put(x, 0, 'governing', 'c6');
        put(x, 2, 'warrior', 'c6', 2);
        put(x, 2, 'warrior', 'c8', 2);
      },
      (c) => removeAllEnemies(c, 1, ['c6', 'c8']),
      autumnWorld,
    );
    expect(warriors(s, 'c6', 2)).toBe(2);
    expect(warriors(s, 'c8', 2)).toBe(0);
  });
  test('a move is no placing', () => {
    const s = new Scene(
      ['council', 'marquise'],
      (x) => {
        put(x, 0, 'governing', 'c6');
        put(x, 1, 'warrior', 'c5', 2);
      },
      (c) =>
        movePieces(c, {
          actor: 1,
          from: { at: 'clearing', clearing: 'c5' },
          to: { at: 'clearing', clearing: 'c6' },
          pieces: [{ seat: 1, kind: 'warrior', count: 2 }],
        }),
      autumnWorld,
    );
    expect(warriors(s, 'c6', 1)).toBe(2);
  });
  test('the Vagabond neither crafts nor explores there', () => {
    const s = from(
      'daylight',
      (x) => {
        put(x, 0, 'governing', 'c6');
        put(x, 1, 'pawn', 'c6');
        x.seats[1]?.items.push(
          { id: 'torch', item: 'torch', exhausted: false, damaged: false },
          { id: 'hammer', item: 'hammer', exhausted: false, damaged: false },
        );
        x.board.c6?.ruin?.items.push({ id: 'ruin-boot', item: 'boot' });
        deal(x, 1, FOX);
      },
      ['vagabond'],
      1,
    );
    expect(starting(s, 'craft:')).toEqual([]);
    expect(starting(s, 'explore')).toEqual([]);
    expect(reason(s, 'explore')).toBe(
      "The Council's governing assembly stops you from changing any pieces there.",
    );
    s.answer('entreat:0:c6');
    expect(starting(s, 'explore')).toEqual(['explore']);
  });
  test('law 17.2.4: the Council may place Loyalists instead', () => {
    const s = from(
      'daylight',
      (x) => {
        put(x, 0, 'governing', 'c5');
        loyal(x, 3);
        deal(x, 1, MOUSE);
      },
      ['marquise'],
      1,
    ).answer('entreat:0:c5');
    expect(s.asked).toEqual(['0 council.entreated']);
    s.answer('loyalists', 2);
    expect(warriors(s, 'c5')).toBe(2);
    expect(summaryOf(s).loyalists).toBe(1);
  });
});

describe('law 17.2.2: a lost assembly', () => {
  const lose = (by: Seat) =>
    new Scene(
      ['council', 'marquise'],
      (x) => {
        put(x, 0, 'assembly', 'c6');
        loyal(x, 2);
      },
      (c) =>
        removePieces(c, 'effect', [{ seat: 0, kind: 'token', name: 'assembly', count: 1, at: 'c6', by }]),
      autumnWorld,
    );
  test('costs a Loyalist if an enemy removes it', () => {
    expect(summaryOf(lose(1))).toMatchObject({ left: 6, loyalists: 1 });
    expect(summaryOf(lose(0))).toMatchObject({ left: 6, loyalists: 2 });
  });
});

describe('law 17.2.5: peacekeepers', () => {
  test('they add to the defender, and take hits after them', () => {
    const s = fight(
      (x) => {
        put(x, 0, 'assembly', 'c6');
        put(x, 0, 'warrior', 'c6', 1);
        put(x, 1, 'warrior', 'c6', 3);
        put(x, 2, 'warrior', 'c6', 2);
        put(x, 2, 'roost', 'c6');
        loadDice(x, 3, 3);
      },
      1,
      2,
      ['marquise', 'eyrie'],
    );
    // The example of Learning to Play, page 11.
    expect(warriors(s, 'c6', 2)).toBe(0);
    expect(warriors(s, 'c6', 0)).toBe(0);
    expect(s.state.board.c6?.buildings).toHaveLength(1);
    expect(warriors(s, 'c6', 1)).toBe(0);
  });
  test('buildings alone are not defenseless with them', () => {
    const attack = (guards: number) =>
      from(
        'daylight',
        (x) => {
          put(x, 0, 'assembly', 'c6');
          put(x, 0, 'warrior', 'c6', guards);
          put(x, 1, 'warrior', 'c6', 3);
          put(x, 2, 'roost', 'c6');
        },
        ['marquise', 'eyrie'],
        1,
      );
    expect(option(attack(2), 'battle:c6:2')?.battle).toMatchObject({
      defenseless: false,
      rolled: { attacker: 3, defender: 2 },
      joins: [{ seat: 0, side: 'defender', count: 2 }],
    });
    expect(option(attack(0), 'battle:c6:2')?.battle?.defenseless).toBe(true);
    expect(option(attack(2), 'battle:c6:0')?.battle?.joins).toBeUndefined();
  });
  test('not for the Vagabond, and an ally attacks with them', () => {
    const arrange = (x: GameState) => {
      put(x, 0, 'assembly', 'c6');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6', 3);
      put(x, 2, 'pawn', 'c6');
      loadDice(x, 0, 0);
    };
    const others: FactionId[] = ['marquise', 'vagabond'];
    expect(fight(arrange, 1, 2, others).find('battleJoined')).toEqual([]);
    expect(fight(arrange, 2, 1, others).find('battleJoined')[0]).toMatchObject({ seat: 0, defends: 1 });
    const allied = fight(
      (x) => {
        arrange(x);
        const own = x.seats[2]?.own as { relations: Record<string, unknown> };
        own.relations[0] = { status: 'allied', aided: 0 };
      },
      2,
      1,
      others,
    );
    expect(allied.find('battleJoined')).toEqual([{ type: 'battleJoined', seat: 0, attacker: 2, at: 'c6' }]);
  });
});
