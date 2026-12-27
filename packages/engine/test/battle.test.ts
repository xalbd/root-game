import { describe, expect, test } from 'vitest';
import type { GameState } from '../src/index.ts';
import { battleOptions, removePieces, startBattle, warriorsAt } from '../src/kit.ts';
import { craftFor, deal, equip, loadDice, put, Scene } from './scene.ts';

const removed = (s: Scene) =>
  s.find('piecesRemoved').map((e) => e.pieces.map((p) => `${p.count} ${p.seat}.${p.name} by ${p.by}`));
const hits = (s: Scene) => s.find('diceRolled')[0]?.hits;

/** Cats (0) attack birds (1) in b2. */
const fight = (arrange: (s: GameState) => void, dice: [number, number] = [2, 1]) =>
  new Scene(
    ['cats', 'birds', 'mice', 'rogue'],
    (s) => {
      loadDice(s, ...dice);
      arrange(s);
    },
    (c) => startBattle(c, 0, 1, 'b2'),
  );

describe('ambush', () => {
  test('faq 6.2.3: warriors that come back to the keep are there when the ambush checks for attackers', () => {
    const ambushed = (keep: string) => {
      const s = fight((x) => {
        put(x, 0, 'keep', keep);
        put(x, 0, 'warrior', 'b2', 2);
        put(x, 1, 'warrior', 'b2', 3);
        deal(x, 0, 'make-sword-1');
        deal(x, 1, 'ambush-fox-0');
      });
      s.answer('ambush:ambush-fox-0').answer('decline');
      expect(s.asked).toEqual(['0 cats.hospitals']);
      expect(s.find('diceRolled')).toEqual([]);
      return s.answer('heal:make-sword-1');
    };
    expect(ambushed('b2').find('diceRolled')).toHaveLength(1);
    const elsewhere = ambushed('a1');
    expect(elsewhere.find('diceRolled')).toHaveLength(0);
    expect(warriorsAt(elsewhere.g, 'a1', 0)).toBe(2);
  });
  test('scouting party: an ambush has no effect on this attacker, so nobody is asked', () => {
    const s = fight((x) => {
      put(x, 0, 'warrior', 'b2', 2);
      put(x, 1, 'warrior', 'b2', 1);
      craftFor(x, 0, 'scouts-1');
      deal(x, 1, 'ambush-fox-0');
    });
    expect(s.asked).toEqual(['0 idle']);
    expect(s.find('diceRolled')).toHaveLength(1);
  });
  test('law 4.3.1.2: a pawn is still there after an ambush', () => {
    const s = new Scene(
      ['cats', 'birds', 'rogue'],
      (x) => {
        put(x, 2, 'pawn', 'b2');
        put(x, 1, 'warrior', 'b2');
        deal(x, 1, 'ambush-fox-0');
      },
      (c) => startBattle(c, 2, 1, 'b2'),
    );
    s.answer('ambush:ambush-fox-0');
    expect(s.find('diceRolled')).toHaveLength(1);
  });
});

describe('rolling', () => {
  test('law 8.2.2: some defenders deal the higher roll', () => {
    const s = new Scene(
      ['cats', 'mice'],
      (x) => {
        loadDice(x, 3, 1);
        put(x, 0, 'warrior', 'b2', 4);
        put(x, 1, 'warrior', 'b2', 4);
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect([hits(s)?.attacker.rolled, hits(s)?.defender.rolled]).toEqual([1, 3]);
    expect(removed(s)).toEqual([['3 0.warrior by 1', '1 1.warrior by 0']]);
  });
  test('law 4.3.5.1 and 7.8.3: extra hits are not limited by warriors, and only the attacker has these', () => {
    const roll = (attacker: number) =>
      hits(
        new Scene(
          ['cats', 'birds'],
          (x) => {
            loadDice(x, 3, 3);
            put(x, 0, 'warrior', 'b2', 1);
            put(x, 1, 'warrior', 'b2', 1);
          },
          (c) => startBattle(c, attacker, 1 - attacker, 'b2'),
        ),
      );
    expect(roll(1)?.attacker).toEqual({
      rolled: 3,
      capped: 1,
      extra: 1,
      from: [{ name: 'Beaks', count: 1 }],
    });
    expect(roll(0)?.defender).toEqual({ rolled: 3, capped: 1, extra: 0 });
  });
  test('law 4.3.5.2: with only buildings or tokens there, the defender takes an extra hit', () => {
    const s = fight(
      (x) => {
        put(x, 0, 'warrior', 'b2', 1);
        put(x, 1, 'roost', 'b2');
      },
      [0, 0],
    );
    expect(hits(s)?.attacker).toEqual({ rolled: 0, capped: 0, extra: 1 });
    expect(removed(s)).toEqual([['1 1.roost by 0']]);
    expect(s.state.seats[0]?.score).toBe(1);
  });
});

describe('effects in battle', () => {
  const armed = (dice: [number, number], ...cards: [number, string][]) =>
    fight((x) => {
      put(x, 0, 'warrior', 'b2', 4);
      put(x, 1, 'warrior', 'b2', 4);
      for (const [seat, card] of cards) craftFor(x, seat, card);
    }, dice);

  test('law 4.3.4: if both sides have effects, the attacker chooses who goes first', () => {
    const start = () => armed([3, 2], [0, 'brutal-1'], [1, 'sappers-1'], [1, 'armorers-1']);
    const s = start();
    expect(s.asked).toEqual(['0 battle.effect']);
    expect(s.options()).toEqual(['use:brutal-1:use', 'defer', 'done']);
    s.answer('defer');
    expect(s.asked).toEqual(['1 battle.effect']);
    s.answer('use:sappers-1:use').answer('done');
    expect(s.options()).toEqual(['use:brutal-1:use', 'done']);
    s.answer('use:brutal-1:use');
    expect(s.find('hitsCounted')[0]?.hits).toEqual({ attacker: 4, defender: 3 });
    expect(s.find('hitsCounted')[0]?.from?.attacker).toContainEqual({ name: 'Brutal Tactics', count: 1 });
    expect(s.find('hitsCounted')[0]?.from?.defender).toEqual([{ name: 'Sappers', count: 1 }]);
    expect(removed(s)).toEqual([['3 0.warrior by 1', '4 1.warrior by 0']]);
    expect(s.state.seats[1]?.score).toBe(1);

    const first = start().answer('done');
    expect(first.asked).toEqual(['1 battle.effect']);
  });
  test('law 4.3.5.3: ignoring rolled hits leaves extra hits', () => {
    const s = armed([3, 3], [0, 'brutal-1'], [1, 'armorers-1']);
    s.answer('use:brutal-1:use').answer('use:armorers-1:use');
    expect(s.find('hitsCounted')[0]?.hits).toEqual({ attacker: 1, defender: 3 });
    expect(s.state.discard).toEqual(['armorers-1']);
  });
  test('law 4.3.2: effects before the roll come before the dice', () => {
    const s = armed([1, 1], [1, 'warm-up-1']);
    expect(s.find('diceRolled')).toEqual([]);
    s.answer('use:warm-up-1:use');
    expect(hits(s)?.defender.extra).toBe(1);
  });
  test('an effect works again in the next battle of the same turn', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        put(x, 0, 'warrior', 'b2', 8);
        put(x, 1, 'warrior', 'b2', 8);
        craftFor(x, 0, 'brutal-1');
      },
      (c) => {
        startBattle(c, 0, 1, 'b2');
        startBattle(c, 0, 1, 'b2');
      },
    );
    s.answer('use:brutal-1:use');
    expect(s.options()).toEqual(['use:brutal-1:use', 'done']);
  });
});

describe('dealing hits', () => {
  const siege = (dice: [number, number], warriors = 0) =>
    new Scene(
      ['cats', 'mice'],
      (x) => {
        loadDice(x, ...dice);
        put(x, 0, 'warrior', 'b2', 4);
        put(x, 0, 'keep', 'b2');
        put(x, 1, 'warrior', 'b2', warriors);
        put(x, 1, 'base', 'b2');
        put(x, 1, 'sympathy', 'b2');
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
  test('the question says how many hits, and whether others were taken already', () => {
    expect(siege([0, 0]).decision()).toMatchObject({
      prompt: 'Choose what takes the hit',
      options: [{ label: 'Take the hit' }],
    });
    expect(siege([2, 2], 1).decision().prompt).toBe('Choose what takes the last hit');
  });
  test('law 4.3.6: the side taking hits chooses which buildings and tokens go', () => {
    const s = siege([0, 0]);
    expect(s.asked).toEqual(['1 battle.hits']);
    const [option] = s.decision().options;
    expect(option?.param).toEqual({
      type: 'allocate',
      total: 1,
      max: { '1:building:base': 1, '1:token:sympathy': 1 },
      keys: {
        '1:building:base': { type: 'piece', seat: 1, kind: 'building', name: 'base' },
        '1:token:sympathy': { type: 'piece', seat: 1, kind: 'token', name: 'sympathy' },
      },
    });
    s.answer('take', { '1:building:base': 1 });
    expect(removed(s)).toEqual([['1 1.base by 0']]);
  });
  test('law 4.3.6: warriors go before anything else, without a question', () => {
    const s = siege([1, 1], 2);
    expect(removed(s)).toEqual([['1 0.warrior by 1', '1 1.warrior by 0']]);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 4.3.6: hits beyond the last piece are lost, and points come for each building and token', () => {
    const s = siege([2, 2]);
    expect(removed(s)).toEqual([['1 1.base by 0', '1 1.sympathy by 0']]);
    expect(s.state.seats.map((p) => p.score)).toEqual([2, 0]);
  });
  test('law 4.3.6: both sides choose at the same time, and neither learns the other choice first', () => {
    const s = new Scene(
      ['rogue', 'mice'],
      (x) => {
        loadDice(x, 1, 0);
        put(x, 0, 'pawn', 'b2');
        equip(x, 0, 'sword', 'tea');
        craftFor(x, 1, 'sappers-1');
        put(x, 1, 'base', 'b2');
        put(x, 1, 'sympathy', 'b2');
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    s.answer('use:sappers-1:use');
    expect(s.asked).toEqual(['0 battle.hits', '1 battle.hits']);
    const before = s.view(1).decisions;
    s.answer('take', { 'item:tea': 1 }, 0);
    expect(s.events).toEqual([]);
    expect(s.view(1).decisions).toEqual(before);
    s.answer('take', { '1:token:sympathy': 1 }, 1);
    expect(s.find('itemsChanged')).toMatchObject([{ seat: 0, ids: ['tea'], damaged: true }]);
    expect(removed(s)).toEqual([['1 1.sympathy by 0']]);
  });
});

describe('a pawn that fights with items', () => {
  const duel = (attacker: number, dice: [number, number], ...items: string[]) =>
    new Scene(
      ['rogue', 'birds'],
      (x) => {
        loadDice(x, ...dice);
        put(x, 0, 'pawn', 'b2');
        equip(x, 0, ...items);
        put(x, 1, 'warrior', 'b2', 5);
      },
      (c) => startBattle(c, attacker, 1 - attacker, 'b2'),
    );
  test('law 9.2.6: swords limit the rolled hits', () => {
    expect(hits(duel(0, [3, 0], 'sword1', 'sword2'))?.attacker).toMatchObject({ rolled: 3, capped: 2 });
  });
  test('law 9.2.4: without a sword he is defenseless', () => {
    expect(hits(duel(1, [0, 0], 'tea'))?.attacker.extra).toBe(2); // and birds always add one
    expect(duel(1, [0, 0], 'tea').find('diceRolled')).toMatchObject([{ defenseless: true }]);
    expect(hits(duel(1, [0, 0], 'sword'))?.attacker.extra).toBe(1);
  });
  test('law 9.2.7: he chooses what is damaged, and ignores hits once nothing is left', () => {
    const s = duel(1, [1, 1], 'sword', 'tea', 'boot');
    expect(s.decision().options[0]?.param).toMatchObject({ type: 'allocate', total: 2 });
    const all = duel(1, [3, 1], 'sword', 'tea');
    expect(all.find('itemsChanged')).toMatchObject([{ ids: ['sword', 'tea'], damaged: true }]);
    expect(all.asked).toEqual(['0 idle']);
  });
  const allied = (dice: [number, number]) =>
    new Scene(
      ['rogue', 'birds', 'cats'],
      (x) => {
        loadDice(x, ...dice);
        put(x, 0, 'pawn', 'b2');
        equip(x, 0, 'sword', 'tea');
        put(x, 1, 'warrior', 'b2', 5);
        put(x, 2, 'warrior', 'b2', 2);
        (x.seats[0] as { own: unknown }).own = { relations: { 2: 'ally' } };
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    ).answer('with:2');
  test('law 9.2.9.2.3: an ally’s warriors count towards the limit', () => {
    const s = allied([3, 0]);
    expect(hits(s)?.attacker).toMatchObject({ rolled: 3, capped: 3 });
    expect(s.find('battleJoined')).toMatchObject([{ seat: 2, attacker: 0 }]);
  });
  test('law 9.2.9.2.4: hits can be split, and too many on the ally ends the friendship', () => {
    const hostile = (split: Record<string, number>) => {
      const s = allied([2, 2]);
      expect(s.decision().options[0]?.param).toMatchObject({
        total: 2,
        max: { 'item:sword': 1, 'item:tea': 1, '2:warrior:warrior': 2 },
      });
      s.answer('take', split);
      return s.state.seats[0]?.own;
    };
    expect(hostile({ '2:warrior:warrior': 2 })).toEqual({ relations: { 1: 'hostile', 2: 'hostile' } });
    expect(hostile({ '2:warrior:warrior': 1, 'item:tea': 1 })).toEqual({
      relations: { 1: 'hostile', 2: 'ally' },
    });
  });
});

describe('who decides', () => {
  test('law 1.5.5.1: a player forced to battle in another turn makes their own decisions', () => {
    const s = new Scene(
      ['birds', 'cats', 'mice'],
      (x) => {
        put(x, 1, 'warrior', 'b2', 3);
        put(x, 2, 'warrior', 'b2', 3);
        deal(x, 1, 'ambush-bird-3');
        deal(x, 2, 'ambush-bird-4');
        craftFor(x, 1, 'brutal-1');
      },
      (c) => startBattle(c, 1, 2, 'b2'),
    );
    expect(s.state.turn.seat).toBe(0);
    s.answer('ambush:ambush-bird-4');
    expect(s.asked).toEqual(['1 battle.foil']);
    s.answer('ambush:ambush-bird-3');
    expect(s.asked).toEqual(['1 battle.effect']);
  });
  test('law 4.3 and 21.8: any enemy with a piece there can be attacked, but not a partner in a coalition', () => {
    const s = new Scene(['cats', 'rogue', 'mice', 'birds'], (x) => {
      put(x, 0, 'warrior', 'b2');
      put(x, 1, 'pawn', 'b2');
      put(x, 2, 'sympathy', 'b2');
      put(x, 3, 'warrior', 'a1');
    });
    const targets = () => battleOptions(s.g, 0).map((o) => o.target);
    expect(targets()).toEqual([1, 2]);
    s.state.seats[1] = {
      ...(s.state.seats[1] as GameState['seats'][number]),
      victory: { type: 'coalition', card: 'dominance-fox', with: 0 },
    };
    expect(targets()).toEqual([2]);
    expect(battleOptions(s.g, 1).map((o) => o.target)).toEqual([2]);
  });
  test('what is said before a battle is what the dice can do', () => {
    // Birds have an extra hit when they attack, and mice always get the higher roll.
    for (const [attacker, defender] of [
      [1, 0],
      [0, 2],
      [3, 0],
      [0, 3],
    ] as const) {
      const at = (dice: [number, number], fights = true) =>
        new Scene(
          ['cats', 'birds', 'mice', 'rogue'],
          (x) => {
            loadDice(x, ...dice);
            put(x, 0, 'warrior', 'b2', 2);
            put(x, 1, 'warrior', 'b2', 4);
            put(x, 2, 'sympathy', 'b2');
            put(x, 3, 'pawn', 'b2');
          },
          (c) => {
            if (fights) startBattle(c, attacker, defender, 'b2');
          },
        );
      const forecast = battleOptions(at([0, 0], false).g, attacker).find(
        (o) => o.target === defender,
      )?.battle;
      if (!forecast) throw new Error('no forecast');
      for (const [i, side] of (['attacker', 'defender'] as const).entries()) {
        const total = (dice: [number, number]) => {
          const s = at(dice);
          if (!hits(s)) s.answer('alone'); // the rogue has an ally there
          const dealt = hits(s)?.[side];
          return dealt && dealt.capped + dealt.extra;
        };
        const certain =
          forecast.extra[side].reduce((n, h) => n + h.count, 0) + (i === 0 && forecast.defenseless ? 1 : 0);
        expect(total([0, 0])).toBe(certain);
        expect(total([3, 3])).toBe(certain + forecast.rolled[side]);
      }
    }
  });
  test('of the crafted cards, only those that a side can use are mentioned beforehand', () => {
    const s = new Scene(['cats', 'birds'], (x) => {
      put(x, 0, 'warrior', 'b2', 2);
      put(x, 1, 'warrior', 'b2', 2);
      craftFor(x, 0, 'sappers-1', 'brutal-1');
      craftFor(x, 1, 'sappers-2');
    });
    expect(battleOptions(s.g, 0)[0]?.battle?.cards).toEqual([
      { seat: 0, card: 'brutal-1' },
      { seat: 1, card: 'sappers-2' },
    ]);
    expect(battleOptions(s.g, 1)[0]?.battle?.cards).toEqual([{ seat: 0, card: 'sappers-1' }]);
  });
  test('a large army still rolls at most 3, which is what everybody reads', () => {
    const s = fight((x) => {
      put(x, 0, 'warrior', 'b2', 6);
      put(x, 1, 'warrior', 'b2', 2);
      deal(x, 1, 'make-sword-1');
    });
    expect(s.view(null).battle?.most).toEqual({ attacker: 3, defender: 2 });
  });
  test('law 4.3.5: everybody reads which extra hits are certain before the roll', () => {
    const s = new Scene(
      ['cats', 'birds'],
      (x) => {
        put(x, 0, 'warrior', 'b2', 1);
        put(x, 1, 'warrior', 'b2', 1);
        deal(x, 0, 'make-sword-1');
      },
      (c) => startBattle(c, 1, 0, 'b2'),
    );
    expect(s.view(null).battle?.sure).toEqual({ attacker: [{ name: 'Beaks', count: 1 }], defender: [] });
  });
  test('the battle in progress is public, and gone afterwards', () => {
    const s = fight((x) => {
      put(x, 0, 'warrior', 'b2', 2);
      put(x, 1, 'warrior', 'b2', 2);
      deal(x, 1, 'make-sword-1');
    });
    expect(s.view(null).battle).toEqual({
      attacker: 0,
      defender: 1,
      ally: null,
      at: 'b2',
      stage: 'ambush',
      dice: null,
      hits: null,
      most: { attacker: 2, defender: 2 },
      rolls: null,
    });
    expect(s.answer('decline').view(null).battle).toBeNull();
  });
  test('law 7.8.4: extra points for removing buildings or tokens come once per battle, and not outside one', () => {
    const points = (cause: 'battle' | 'effect') =>
      new Scene(
        ['birds', 'mice'],
        (x) => put(x, 1, 'sympathy', 'b2', 2),
        (c) => {
          removePieces(c, cause, [{ seat: 1, kind: 'token', name: 'sympathy', count: 2, at: 'b2', by: 0 }]);
        },
      ).state.seats[0]?.score;
    expect([points('battle'), points('effect')]).toEqual([3, 2]);
  });
});
