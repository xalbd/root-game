import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type { CardId, ClearingId, CultSummary, FactionId, GameState, Phase, Seat } from '../src/index.ts';
import {
  buildingsAt,
  canPlace,
  discard,
  inSupply,
  removeAllEnemies,
  rulerOf,
  startBattle,
  warriorsAt,
} from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { deal, loadDice, pull, put, Scene } from './scene.ts';

/*
 * The test map, with the open slots of each clearing. All of these are connected to b2.
 *   a1 fox 2     b1 rabbit 1  c1 mouse 2
 *   a2 mouse 1   b2 fox 2     c2 rabbit 2
 *   a3 rabbit 2  b3 mouse 2   c3 fox 2
 */
type Arrange = (s: GameState) => void;
type Suit = 'fox' | 'rabbit' | 'mouse';

const outcast = (s: GameState, suit: Suit, hated = false, seat = 0) =>
  Object.assign(s.seats[seat]?.own as object, { outcast: suit, hated });
const acolytes = (s: GameState, count: number, seat = 0) => {
  const st = s.seats[seat];
  if (!st) return;
  st.supply.warrior = (st.supply.warrior ?? 0) - count;
  st.boxed = count;
};
const lose = (s: GameState, ...cards: CardId[]) => s.seats[0]?.piles.lostSouls?.push(...pull(s, cards));

/** The turn of the Cult in seat 0, from the start of a phase. The Outcast is the fox unless `arrange` says otherwise. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['birds']) =>
  new Scene(['cult', ...others], (s) => {
    outcast(s, 'fox');
    arrange(s);
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
  });
const summaryOf = (s: Scene, seat: Seat = 0) => s.view(null).seats[seat]?.summary as CultSummary;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const boxed = (s: Scene, seat = 0) => s.state.seats[seat]?.boxed;
const pile = (s: Scene, name: string, seat = 0) => s.state.seats[seat]?.piles[name];
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const option = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id);

const [fox1, fox2, fox3] = ['make-boot-2', 'make-sword-1', 'robbery-1'] as [string, string, string];
const [rabbit1, rabbit2] = ['make-boot-1', 'make-coins-1'] as [string, string];
const [mouse1, mouse2] = ['make-sword-2', 'make-tea-1'] as [string, string];
const [bird1, bird2] = ['sappers-1', 'armorers-1'] as [string, string];

describe('setup', () => {
  const setup = (order: FactionId[]) =>
    new Scene(order, (s) => {
      s.stack = [
        { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
        { id: 1, kind: 'setup', step: 'next', data: 0 },
      ];
      s.nextFrameId = 2;
    });

  test('law 10.3.1 and 10.3.4: 25 warriors and 5 gardens of each suit', () => {
    expect(factions.find((f) => f.id === 'cult')?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 25 },
      'garden-fox': { kind: 'building', count: 5 },
      'garden-rabbit': { kind: 'building', count: 5 },
      'garden-mouse': { kind: 'building', count: 5 },
    });
  });
  test('law 10.3.2: opposite another start, with 4 warriors, a garden, and a warrior next to it', () => {
    const s = setup(['cult', 'marquise']).answer('keep:c1');
    for (const o of ['sawmill:c1', 'workshop:c1', 'recruiter:b2']) s.answer(o);
    expect(s.state.seats[0]?.home).toBe('a3');
    expect(warriors(s, 'a3')).toBe(4);
    expect(buildingsAt(s.g, 'a3', 0, 'garden-rabbit')).toBe(1);
    expect(['a2', 'b2', 'b3'].map((at) => warriors(s, at))).toEqual([1, 1, 1]);
    expect(s.asked).toEqual(['0 cult.outcast']);
  });
  test('law 10.3.2: in any corner if nobody has started', () => {
    const s = setup(['cult', 'alliance']);
    expect(s.asked).toEqual(['0 cult.corner']);
    expect(s.options()).toEqual(['start:a1', 'start:c3', 'start:c1', 'start:a3']);
    s.answer('start:a1');
    expect(s.state.seats[0]?.home).toBe('a1');
  });
  test('law 10.3.3: any suit can be the first Outcast, and it is not Hated', () => {
    const s = setup(['cult', 'alliance']).answer('start:a1');
    expect(s.options()).toEqual(['outcast:fox', 'outcast:rabbit', 'outcast:mouse']);
    s.answer('outcast:mouse');
    // The first turn begins with an empty Lost Souls pile, so it becomes Hated at once (10.4.1).
    const said = s.find('faction').map((e) => e.event);
    expect(said).toEqual([
      { type: 'outcast', suit: 'mouse', hated: false },
      { type: 'outcast', suit: 'mouse', hated: true },
    ]);
  });
});

describe('abilities', () => {
  test('law 10.2.4: one garden rules, against any number and against Lords of the Forest', () => {
    const s = new Scene(['cult', 'eyrie'], (x) => {
      put(x, 0, 'garden-fox', 'a1');
      put(x, 1, 'warrior', 'a1', 5);
      put(x, 0, 'warrior', 'b1', 2);
      put(x, 1, 'warrior', 'b1', 2);
    });
    expect(rulerOf(s.g, 'a1')).toBe(0);
    expect(rulerOf(s.g, 'b1')).toBe(1);
  });
  test('law 10.2.3: warriors lost as the defender become acolytes', () => {
    const s = new Scene(
      ['birds', 'cult'],
      (x) => {
        put(x, 0, 'warrior', 'b2', 3);
        put(x, 1, 'warrior', 'b2', 3);
        loadDice(x, 1, 0); // The birds deal an extra hit.
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect(boxed(s, 1)).toBe(2);
    expect(inSupply(s.g, 1, 'warrior')).toBe(22);
  });
  test('law 10.2.3: warriors lost as the attacker, or outside battle, go to the supply', () => {
    const attack = new Scene(
      ['cult', 'birds'],
      (x) => {
        put(x, 0, 'warrior', 'b2', 3);
        put(x, 1, 'warrior', 'b2', 3);
        loadDice(x, 2, 1);
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect([warriors(attack, 'b2'), boxed(attack)]).toEqual([2, 0]);
    const swept = new Scene(
      ['birds', 'cult'],
      (x) => put(x, 1, 'warrior', 'b2', 3),
      (c) => removeAllEnemies(c, 0, ['b2']),
    );
    expect([boxed(swept, 1), inSupply(swept.g, 1, 'warrior')]).toEqual([0, 25]);
  });
  test('law 10.2.5: a random card for each garden lost', () => {
    const s = new Scene(
      ['birds', 'cult'],
      (x) => {
        put(x, 1, 'garden-fox', 'b2', 2);
        deal(x, 1, fox1, rabbit1, mouse1);
      },
      (c) => removeAllEnemies(c, 0, ['b2']),
    );
    expect(s.state.hands[1]).toHaveLength(1);
    expect(pile(s, 'lostSouls', 1)).toHaveLength(2);
    expect(s.state.seats[0]?.score).toBe(2);
  });
  test('law 10.2.6: everything that anyone discards goes to the Lost Souls, dominance cards too', () => {
    const dominance = 'dominance-fox';
    const s = new Scene(
      ['birds', 'cult', 'cats'],
      (x) => deal(x, 0, fox1, dominance),
      (c) => {
        discard(c, 0, fox1);
        discard(c, 0, dominance);
      },
    );
    expect(pile(s, 'lostSouls', 1)).toEqual([fox1, dominance]);
    expect([s.state.discard, s.state.available]).toEqual([[], []]);
    expect(s.view(null).seats[1]?.piles.lostSouls?.cards).toEqual([fox1, dominance]);
  });
});

describe('birdsong', () => {
  test('law 10.4.1: the most common suit is the new Outcast, and birds do not count', () => {
    const s = from('birdsong', (x) => lose(x, mouse1, mouse2, rabbit1, bird1, bird2, 'claim-1'));
    expect(summaryOf(s)).toMatchObject({ outcast: 'mouse', hated: false });
  });
  test('law 10.4.1: Hated if it stays the same, or on a tie', () => {
    const same = from('birdsong', (x) => lose(x, fox1));
    expect(summaryOf(same)).toMatchObject({ outcast: 'fox', hated: true });
    const tie = from('birdsong', (x) => lose(x, mouse1, rabbit1));
    expect(summaryOf(tie)).toMatchObject({ outcast: 'fox', hated: true });
    const again = from('birdsong', (x) => outcast(x, 'fox', true));
    expect(summaryOf(again)).toMatchObject({ outcast: 'fox', hated: true });
    const moved = from('birdsong', (x) => {
      outcast(x, 'fox', true);
      lose(x, mouse1);
    });
    expect(summaryOf(moved)).toMatchObject({ outcast: 'mouse', hated: false });
  });
  test('law 10.4.2: then the Lost Souls are discarded, and dominance cards become available', () => {
    const s = from('birdsong', (x) => lose(x, mouse1, 'dominance-fox'), ['birds', 'cats']);
    expect(pile(s, 'lostSouls')).toEqual([]);
    expect([s.state.discard, s.state.available]).toEqual([[mouse1], ['dominance-fox']]);
  });

  /** Mice are the Outcast, so conspiracies happen in a2, c1 and b3, at full cost. */
  const conspire = (count: number, arrange: Arrange, others?: FactionId[]) =>
    from(
      'birdsong',
      (x) => {
        lose(x, mouse1);
        acolytes(x, count);
        arrange(x);
      },
      others,
    );
  test('law 10.4.3: only in Outcast clearings, for 2, 2 and 3 acolytes', () => {
    const scene = (n: number) =>
      conspire(n, (x) => {
        for (const at of ['b3', 'b2']) {
          put(x, 0, 'warrior', at);
          put(x, 1, 'warrior', at);
          put(x, 1, 'roost', at);
        }
      });
    expect(scene(1).decision().lawRef).toBe('10.5');
    const two = scene(2);
    expect(two.options()).toContain('battle:b3:1');
    expect(two.options()).not.toContain('battle:b2:1');
    expect(starting(two, 'convert')).toEqual(['convert:b3:1:warrior']);
    expect(starting(two, 'sanctify')).toEqual([]);
    expect(reason(two, 'sanctify')).toContain('3 acolytes');
    expect(starting(scene(3), 'sanctify')).toEqual(['sanctify:b3:1:roost']);
  });
  test('law 10.4.3: one less while the Outcast is Hated', () => {
    const s = from('birdsong', (x) => {
      acolytes(x, 2);
      put(x, 1, 'roost', 'b2');
      put(x, 1, 'warrior', 'b2');
    });
    expect(summaryOf(s).costs).toEqual({ crusade: 1, convert: 1, sanctify: 2 });
    s.answer('convert:b2:1:warrior');
    expect(boxed(s)).toBe(1);
  });
  test('law 10.4.3.1: a crusade is a battle, or a move and then a battle there if wished', () => {
    const arrange = (x: GameState) => {
      put(x, 0, 'warrior', 'b3', 3);
      put(x, 1, 'warrior', 'b2', 1);
    };
    const s = conspire(4, arrange).answer('move:b3:b2', 2);
    expect(boxed(s)).toBe(2);
    expect(s.asked).toEqual(['0 cult.crusade']);
    expect(s.options()).toEqual(['battle:b2:1', 'done']);
    s.answer('done');
    expect(s.asked).toEqual(['0 turn.action']);
    const quiet = conspire(4, arrange).answer('move:b3:a3', 1);
    expect(quiet.asked).toEqual(['0 turn.action']);
  });
  test('law 10.4.3.2: convert replaces an enemy warrior', () => {
    const s = conspire(2, (x) => put(x, 1, 'warrior', 'b3', 2)).answer('convert:b3:1:warrior');
    expect([warriors(s, 'b3', 0), warriors(s, 'b3', 1)]).toEqual([1, 1]);
    expect(boxed(s)).toBe(0);
    expect(inSupply(s.g, 0, 'warrior')).toBe(24);
  });
  test('law 8.2.6: convert is no move, so it says nothing about Outrage', () => {
    const s = conspire(
      4,
      (x) => {
        put(x, 1, 'warrior', 'b3', 2);
        put(x, 1, 'sympathy', 'b3');
        put(x, 0, 'warrior', 'b2');
      },
      ['alliance'],
    );
    expect(option(s, 'convert:b3:1:warrior')?.consequences).toBeUndefined();
  });
  test('law 10.4.3.3: sanctify replaces an enemy building with a garden of the Outcast suit, for a point', () => {
    const s = conspire(3, (x) => put(x, 1, 'roost', 'a2'));
    expect(option(s, 'sanctify:a2:1:roost')?.points).toBe(1);
    s.answer('sanctify:a2:1:roost');
    expect(buildingsAt(s.g, 'a2', 0, 'garden-mouse')).toBe(1);
    expect(buildingsAt(s.g, 'a2', 1)).toBe(0);
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('law 21.23: not where the Cult cannot place, nor without a garden left', () => {
    const keep = conspire(
      3,
      (x) => {
        put(x, 1, 'keep', 'b3');
        put(x, 1, 'warrior', 'b3');
        put(x, 1, 'sawmill', 'b3');
      },
      ['marquise'],
    );
    expect(canPlace(keep.g, 0, 'warrior', 'b3')).toBe(false);
    expect([...starting(keep, 'convert'), ...starting(keep, 'sanctify')]).toEqual([]);
    const empty = conspire(3, (x) => {
      put(x, 1, 'roost', 'b3');
      put(x, 1, 'warrior', 'b3');
      const st = x.seats[0];
      if (st) st.supply['garden-mouse'] = 0;
    });
    expect(starting(empty, 'sanctify')).toEqual([]);
    expect(reason(empty, 'sanctify')).toBe('All your mouse gardens are on the map.');
  });
});

describe('daylight', () => {
  const day = (arrange: Arrange) => from('daylight', arrange);

  test('law 10.5.1: build a garden in a matching clearing you rule', () => {
    const s = day((x) => {
      put(x, 0, 'warrior', 'b2');
      put(x, 0, 'warrior', 'b1');
      deal(x, 0, fox1, mouse1, bird1);
    });
    expect(starting(s, 'build')).toEqual([`build:b2:${fox1}`]);
    s.answer(`build:b2:${fox1}`);
    expect(buildingsAt(s.g, 'b2', 0, 'garden-fox')).toBe(1);
    expect(pile(s, 'revealed')).toEqual([fox1]);
    expect(s.state.hands[0]).toEqual([mouse1, bird1]);
  });
  test('law 10.5.2 and 10.2.2: recruit in any matching clearing, and birds are not wild', () => {
    const s = day((x) => deal(x, 0, rabbit1, bird1));
    expect(starting(s, 'recruit')).toEqual(['b1', 'c2', 'a3'].map((at) => `recruit:${at}:${rabbit1}`));
    s.answer(`recruit:c2:${rabbit1}`);
    expect(warriors(s, 'c2')).toBe(1);
    expect(starting(s, 'recruit')).toEqual([]);
  });
  test('law 10.5.3: score for the gardens of a suit, once per suit, and the card is lost', () => {
    const s = day((x) => {
      put(x, 0, 'garden-fox', 'b2', 2);
      put(x, 0, 'garden-fox', 'a1', 1);
      put(x, 0, 'garden-rabbit', 'c2', 2);
      deal(x, 0, fox1, fox2, rabbit1, mouse1, bird1);
    });
    expect(starting(s, 'ritual')).toEqual([
      `ritual:fox:${fox1}`,
      `ritual:fox:${fox2}`,
      `ritual:rabbit:${rabbit1}`,
    ]);
    expect(option(s, `ritual:fox:${fox1}`)?.points).toBe(2);
    s.answer(`ritual:fox:${fox1}`);
    expect(s.state.seats[0]?.score).toBe(2);
    expect(pile(s, 'lostSouls')).toEqual([fox1]);
    expect(starting(s, 'ritual')).toEqual([`ritual:rabbit:${rabbit1}`]);
  });
  test('law 10.5.3: one garden is worth nothing, but the card may still be spent', () => {
    const s = day((x) => {
      put(x, 0, 'garden-fox', 'b2');
      deal(x, 0, fox1, mouse1);
    });
    expect(starting(s, 'ritual')).toEqual([`ritual:fox:${fox1}`]);
    s.answer(`ritual:fox:${fox1}`);
    expect([s.state.seats[0]?.score, pile(s, 'lostSouls')]).toEqual([0, [fox1]]);
  });
  test('law 10.5.4: only a bird card makes an acolyte', () => {
    const s = day((x) => deal(x, 0, bird1, fox1));
    expect(starting(s, 'sacrifice')).toEqual([`sacrifice:${bird1}`]);
    s.answer(`sacrifice:${bird1}`);
    expect(boxed(s)).toBe(1);
    expect(pile(s, 'revealed')).toEqual([bird1]);
  });
});

describe('evening', () => {
  test('law 10.6.1: the revealed cards come back', () => {
    const s = from('daylight', (x) => deal(x, 0, bird1, bird2))
      .answer(`sacrifice:${bird1}`)
      .answer('end');
    expect(s.state.hands[0]).toEqual([bird2, bird1]);
    expect(pile(s, 'revealed')).toEqual([]);
  });
  test('law 10.6.2: craft with gardens of the Outcast suit only', () => {
    const evening = (suit: Suit) =>
      from('evening', (x) => {
        outcast(x, suit);
        put(x, 0, 'garden-rabbit', 'c2', 2);
        put(x, 0, 'garden-fox', 'b2');
        deal(x, 0, rabbit1, rabbit2, fox1);
      });
    expect(evening('rabbit').view(0).seats[0]?.crafting).toEqual({ rabbit: 2 });
    expect(evening('fox').view(0).seats[0]?.crafting).toEqual({ fox: 1 });
    expect(starting(evening('mouse'), 'craft')).toEqual([]);
    const s = evening('rabbit');
    const [first] = starting(s, 'craft');
    s.answer(first as string);
    expect(pile(s, 'lostSouls')).toHaveLength(1);
  });
  test('law 10.6.3: one card, and one more for each suit with two gardens', () => {
    const drawn = (arrange: Arrange) => {
      const s = from('evening', arrange);
      return s.state.hands[0]?.length;
    };
    expect(drawn(() => {})).toBe(1);
    expect(
      drawn((x) => {
        put(x, 0, 'garden-rabbit', 'c2', 2);
        put(x, 0, 'garden-fox', 'b2', 2);
        put(x, 0, 'garden-mouse', 'a2', 1);
      }),
    ).toBe(3);
  });
  test('an empty hand after spending every card still ends the turn', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'garden-fox', 'b2', 2);
      deal(x, 0, fox3);
    });
    s.answer(`ritual:fox:${fox3}`).answer('end');
    expect(s.state.turn.seat).toBe(1);
  });
});
