import { describe, expect, test } from 'vitest';
import type { GameState } from '../../src/index.ts';
import { craftOptions, startBattle } from '../../src/kit.ts';
import { craftFor, deal, equip, loadDice, put } from '../scene.ts';
import { dominant, items, removed, scene, scores, setScore } from './table.ts';

const ARMORERS = 'use:armorers-bird-1:use';
const SAPPERS = 'use:sappers-bird-1:use';
const BRUTAL = 'use:brutal-tactics-bird-1:use';

/** Cats (0) attack mice (1) in a fox clearing. Mice deal the higher roll when they defend (Law 8.2.2). */
const fight = (
  dice: [number, number],
  arrange: (s: GameState) => void,
  [mine, theirs]: [number, number] = [5, 5],
) =>
  scene(
    ['cats', 'mice', 'birds'],
    (s) => {
      loadDice(s, ...dice);
      if (mine) put(s, 0, 'warrior', 'c6', mine);
      if (theirs) put(s, 1, 'warrior', 'c6', theirs);
      arrange(s);
    },
    (c) => startBattle(c, 0, 1, 'c6'),
  );
const counted = (s: ReturnType<typeof fight>) => s.find('hitsCounted').map((e) => e.hits);

describe('Armorers', () => {
  test('either side may discard it to ignore every rolled hit it takes', () => {
    const attacker = fight([3, 2], (x) => craftFor(x, 0, 'armorers-bird-1'));
    expect(attacker.asked).toEqual(['0 battle.effect']);
    expect(attacker.decision().options[0]).toMatchObject({
      label: 'Armorers: Ignore all 3 rolled hits',
      card: 'armorers-bird-1',
    });
    attacker.answer(ARMORERS);
    expect(removed(attacker)).toEqual([['2 1.warrior c6']]);
    expect(attacker.state.discard).toEqual(['armorers-bird-1']);
    expect(attacker.state.seats[0]?.play).toEqual([]);

    const defender = fight([3, 2], (x) => craftFor(x, 1, 'armorers-bird-2'));
    defender.answer('use:armorers-bird-2:use');
    expect(removed(defender)).toEqual([['3 0.warrior c6']]);
  });
  test('it is a choice', () => {
    const s = fight([1, 1], (x) => craftFor(x, 1, 'armorers-bird-1')).answer('done');
    expect(removed(s)).toEqual([['1 0.warrior c6', '1 1.warrior c6']]);
    expect(s.state.seats[1]?.play).toEqual(['armorers-bird-1']);
  });
  test('law 4.3.5.3: extra hits still land, whichever was used first', () => {
    const start = () =>
      fight([3, 3], (x) => {
        craftFor(x, 0, 'brutal-tactics-bird-1');
        craftFor(x, 1, 'armorers-bird-1');
      });
    const after = start().answer(BRUTAL).answer(ARMORERS);
    const before = start().answer('defer').answer(ARMORERS).answer(BRUTAL);
    for (const s of [after, before]) {
      expect(counted(s)).toEqual([{ attacker: 1, defender: 3 }]);
      expect(removed(s)).toEqual([['3 0.warrior c6', '1 1.warrior c6']]);
    }
  });
  test('law 4.3.5.2: a building without defenders still takes the extra hit', () => {
    const s = fight(
      [2, 2],
      (x) => {
        put(x, 1, 'base', 'c6');
        craftFor(x, 1, 'armorers-bird-1');
      },
      [2, 0],
    ).answer(ARMORERS);
    expect(removed(s)).toEqual([['1 1.base c6']]);
  });
  test('law 4.3.1.2: the hits of an ambush were not rolled', () => {
    const s = fight([0, 0], (x) => {
      craftFor(x, 0, 'armorers-bird-1');
      deal(x, 1, 'ambush-fox-1');
    });
    s.answer('ambush:ambush-fox-1');
    expect(removed(s)).toEqual([['2 0.warrior c6']]);
    expect(s.asked).toEqual(['0 idle']); // and with no rolled hits there is nothing to ignore
    expect(s.state.seats[0]?.play).toEqual(['armorers-bird-1']);
  });
  test('law 4.3.3.1: only hits within the limit count as rolled', () => {
    const s = fight([3, 3], (x) => craftFor(x, 0, 'armorers-bird-1'), [3, 1]);
    expect(s.decision().options[0]?.label).toBe('Armorers: Ignore the rolled hit');
    s.answer(ARMORERS);
    expect(counted(s)).toEqual([{ attacker: 3, defender: 0 }]);
    expect(removed(s)).toEqual([['1 1.warrior c6']]);
  });
  test('law 9.2.7: it saves items too', () => {
    const s = scene(
      ['rogue', 'cats'],
      (x) => {
        loadDice(x, 2, 2);
        put(x, 0, 'pawn', 'c6');
        equip(x, 0, 'sword', 'tea', 'boot');
        put(x, 1, 'warrior', 'c6', 3);
        craftFor(x, 0, 'armorers-bird-1');
      },
      (c) => startBattle(c, 0, 1, 'c6'),
    ).answer(ARMORERS);
    expect(items(s, 0).filter((i) => i.damaged)).toEqual([]);
    expect(removed(s)).toEqual([['1 1.warrior c6']]);
  });
});

describe('Sappers', () => {
  test('the defender may discard it for an extra hit, whatever the dice and the warriors say', () => {
    const s = fight(
      [0, 0],
      (x) => {
        put(x, 1, 'base', 'c6');
        craftFor(x, 1, 'sappers-bird-1');
      },
      [2, 0],
    );
    expect(s.decision().options[0]).toMatchObject({ label: 'Sappers: Deal an extra hit' });
    s.answer(SAPPERS);
    expect(removed(s)).toEqual([['1 0.warrior c6', '1 1.base c6']]);
    expect(s.state.discard).toEqual(['sappers-bird-1']);
  });
  test('the attacker has no use for it', () => {
    const s = fight([1, 1], (x) => craftFor(x, 0, 'sappers-bird-1'));
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 4.1.4: once discarded, another one can be crafted', () => {
    const s = fight([0, 0], (x) => {
      put(x, 1, 'sympathy', 'c5');
      craftFor(x, 1, 'sappers-bird-1');
      deal(x, 1, 'sappers-bird-2');
    });
    const crafts = () => craftOptions(s.g, 1).options.map((o) => o.subject);
    expect(crafts()).toEqual([]);
    s.answer('decline').answer(SAPPERS);
    expect(crafts()).toEqual([{ type: 'card', card: 'sappers-bird-2' }]);
  });
});

describe('Brutal Tactics', () => {
  test('the attacker may deal an extra hit in every battle, and each time the defender scores', () => {
    const s = scene(
      ['cats', 'mice'],
      (x) => {
        loadDice(x, 0, 0);
        put(x, 0, 'warrior', 'c6', 8);
        put(x, 1, 'warrior', 'c6', 8);
        craftFor(x, 0, 'brutal-tactics-bird-1');
      },
      (c) => {
        startBattle(c, 0, 1, 'c6');
        startBattle(c, 0, 1, 'c6');
      },
    );
    s.answer(BRUTAL);
    expect(scores(s)).toEqual([0, 1]);
    expect(removed(s)).toEqual([['1 1.warrior c6']]);
    expect(s.asked).toEqual(['0 battle.effect']);
    s.answer(BRUTAL);
    expect(scores(s)).toEqual([0, 2]);
    expect(s.state.seats[0]?.play).toEqual(['brutal-tactics-bird-1']);
  });
  test('the defender has no use for it', () => {
    expect(fight([1, 1], (x) => craftFor(x, 1, 'brutal-tactics-bird-1')).asked).toEqual(['0 idle']);
  });
  test('law 3.1: the point may win the defender the game before any hit lands', () => {
    const s = fight(
      [3, 3],
      (x) => {
        setScore(x, 0, 29);
        setScore(x, 1, 29);
        put(x, 1, 'base', 'c6');
        craftFor(x, 0, 'brutal-tactics-bird-1');
      },
      [5, 1],
    ).answer(BRUTAL);
    expect(s.state.winners).toEqual([1]);
    expect(removed(s)).toEqual([]);
  });
  test('law 3.3.1: a defender with a dominance card scores nothing, but still takes the hit', () => {
    const s = fight([0, 0], (x) => {
      dominant(x, 1);
      craftFor(x, 0, 'brutal-tactics-bird-1');
    }).answer(BRUTAL);
    expect(scores(s)).toEqual([0, 0, 0]);
    expect(removed(s)).toEqual([['1 1.warrior c6']]);
  });
});

describe('Scouting Party', () => {
  test('as attacker, you are not affected by ambush cards, so nobody is asked for one', () => {
    const s = fight([1, 1], (x) => {
      craftFor(x, 0, 'scouting-party-mouse-1');
      deal(x, 1, 'ambush-fox-1');
    });
    expect(s.find('ambushDeclined')).toEqual([]);
    expect(removed(s)).toEqual([['1 0.warrior c6', '1 1.warrior c6']]);
    expect(s.state.hands[1]).toEqual(['ambush-fox-1']);
  });
  test('as defender, it changes nothing', () => {
    const s = fight([1, 1], (x) => {
      craftFor(x, 1, 'scouting-party-mouse-1');
      deal(x, 0, 'ambush-bird-1');
      deal(x, 1, 'ambush-fox-1');
    });
    expect(s.asked).toEqual(['1 battle.ambush']);
    expect(s.answer('ambush:ambush-fox-1').asked).toEqual(['0 battle.foil']);
  });
});

test('law 4.3.4: with effects on both sides, the attacker says who goes first, and all of them count', () => {
  const s = fight([3, 2], (x) => {
    craftFor(x, 0, 'armorers-bird-1', 'brutal-tactics-bird-1', 'sappers-bird-2');
    craftFor(x, 1, 'armorers-bird-2', 'sappers-bird-1', 'brutal-tactics-bird-2');
  });
  expect(s.options()).toEqual([ARMORERS, BRUTAL, 'defer', 'done']);
  s.answer('defer');
  expect(s.options()).toEqual(['use:armorers-bird-2:use', SAPPERS, 'done']);
  s.answer('use:armorers-bird-2:use').answer(SAPPERS).answer(ARMORERS).answer(BRUTAL);
  expect(counted(s)).toEqual([{ attacker: 1, defender: 1 }]);
  expect(removed(s)).toEqual([['1 0.warrior c6', '1 1.warrior c6']]);
  expect(s.state.discard.toSorted()).toEqual(['armorers-bird-1', 'armorers-bird-2', 'sappers-bird-1']);
});
test('the effects of a player who is not in the battle stay out of it', () => {
  const s = fight([2, 2], (x) =>
    craftFor(x, 2, 'armorers-bird-1', 'sappers-bird-1', 'brutal-tactics-bird-1', 'scouting-party-mouse-1'),
  );
  expect(s.asked).toEqual(['0 idle']);
  expect(counted(s)).toEqual([]);
});
