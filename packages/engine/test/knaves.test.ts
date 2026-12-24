import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type { ClearingId, FactionId, GameState, Item, KnavesSummary, Phase, Seat } from '../src/index.ts';
import { type Captain, setUp } from '../src/index.ts';
import { startBattle, warriorsAt } from '../src/kit.ts';
import { removeAllEnemies } from '../src/rules/pieces.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, camp, deal, loadDice, put, Scene } from './scene.ts';

/*
 * The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. Ruins in 4, 6, 7, 11 (see the map).
 * Forests: A 1 2 3 4, B 1 4 5 6, C 3 4 6 7 8, D 5 6 9, E 6 7 11 12, F 7 8 12, G 6 9 10 11.
 */
type Arrange = (s: GameState) => void;
const TRIO: Captain[] = ['thief', 'tinker', 'ranger'];

/** Those who were chosen, and who of them acts. */
const crew = (s: GameState, captains: Captain[], acting: Captain | null, spent: Captain[] = []) => {
  (s.seats[0] as { own: unknown }).own = {
    captains,
    spent,
    acting,
    isLate: false,
    fight: null,
    isFilching: false,
  };
};
const own = (s: GameState, ...items: Item[]) =>
  s.seats[0]?.items.push(
    ...items.map((item, i) => ({ id: `own-${item}-${i}`, item, exhausted: false, damaged: false })),
  );
/** From the start of a phase. The Knaves sit in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise']) =>
  new Scene(
    ['knaves', ...others],
    (s) => {
      crew(s, TRIO, phase === 'daylight' ? 'thief' : null);
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
/** Their Daylight, with this Captain in a clearing or a forest. */
const day = (captain: Captain, place: string, arrange: Arrange = () => {}, others?: FactionId[]) =>
  from(
    'daylight',
    (s) => {
      crew(s, [captain, ...TRIO.filter((x) => x !== captain).slice(0, 2)], captain);
      if (place.startsWith('c')) put(s, 0, captain, place);
      else camp(s, 0, captain, place);
      arrange(s);
    },
    others,
  );
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const camped = (s: Scene, forest: string, seat: Seat = 0) => s.state.camps?.[forest]?.[seat] ?? 0;
const acclaimed = (s: Scene) =>
  Object.entries(s.state.board).flatMap(([at, c]) =>
    c.tokens.some((t) => t.name === 'acclaim') ? [at] : [],
  );
const where = (s: Scene, captain: Captain) => {
  const at = s.state.seats[0]?.champions?.[captain];
  return at ? (at.at === 'clearing' ? at.clearing : at.forest) : null;
};
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as KnavesSummary;
const left = (s: Scene) => summaryOf(s).day?.left;
const down = (s: Scene) => s.state.seats[0]?.items.filter((x) => x.exhausted).map((x) => x.item);
const hand = (s: Scene, seat: Seat = 0) => s.state.hands[seat]?.length;
/** Nobody plays an ambush or anything else. */
const calm = (s: Scene) => {
  while (/battle\.(ambush|effect|foil)/.test(s.asked[0] ?? ''))
    s.answer(s.options().find((x) => /decline|done/.test(x)) as string);
  return s;
};

const [FOX, FOX2, FOX3, MOUSE] = [
  'anvil-fox-1',
  'foxfolk-steel-fox-1',
  'gently-used-knapsack-fox-1',
  'root-tea-mouse-1',
] as const;

describe('setup', () => {
  test('law 18.2.1: never with the Vagabond', () => {
    expect(() => setUp(['knaves', 'vagabond'], [1, 2, 3, 4])).toThrow('play together');
    expect(() => setUp(['vagabond', 'knaves'], [1, 2, 3, 4])).toThrow('play together');
  });
  test('law 18.3.1', () => {
    expect(factions.find((f) => f.id === 'knaves')?.pieces).toMatchObject({
      warrior: { count: 10 },
      acclaim: { count: 8 },
    });
  });
  test('law 18.3.2 to 18.3.4: three Captains in three forests, a Skunk each, and six items', () => {
    const s = new Scene(
      ['knaves', 'marquise'],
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
    while (s.asked[0]?.startsWith('1 ')) s.answer(s.options()[0] as string);
    expect(s.options()).toHaveLength(12);
    s.answer('thief');
    expect(s.options()).toHaveLength(11);
    s.answer('tinker').answer('ronin');
    s.answer('forest:A');
    expect(s.options()).not.toContain('forest:A');
    s.answer('forest:C').answer('forest:G');
    expect(['A', 'C', 'G'].map((f) => camped(s, f))).toEqual([2, 2, 2]);
    expect([where(s, 'thief'), where(s, 'tinker'), where(s, 'ronin')]).toEqual(['A', 'C', 'G']);
    expect(s.state.seats[0]?.supply.warrior).toBe(7);
    // Two bags, since each brings its own.
    expect(s.state.seats[0]?.items.map((x) => x.item)).toEqual([
      'boot',
      'bag',
      'bag',
      'hammer',
      'boot',
      'sword',
    ]);
  });
});

describe('Birdsong', () => {
  test('law 18.4: a face-up Captain acts', () => {
    const s = from('birdsong', (x) => {
      crew(x, TRIO, null, ['thief']);
      put(x, 0, 'ranger', 'c1');
    });
    expect(starting(s, 'ready:')).toEqual(['ready:tinker', 'ready:ranger']);
    s.answer('ready:ranger');
    expect(s.asked).toEqual(['0 turn.action']);
    expect(summaryOf(s)).toMatchObject({ acting: 'ranger', day: { left: 4, of: 4 } });
  });
  test('law 18.4: one who is gone returns to a forest, prisoners near it go free, and there are three actions', () => {
    const s = from('birdsong', (x) => {
      camp(x, 1, 'warrior', 'A', 1);
      camp(x, 1, 'warrior', 'B', 2);
      camp(x, 1, 'warrior', 'F', 1);
    });
    const before = s.state.seats[1]?.supply.warrior ?? 0;
    s.answer('ready:thief').answer('forest:A');
    expect(where(s, 'thief')).toBe('A');
    expect([camped(s, 'A', 1), camped(s, 'B', 1), camped(s, 'F', 1)]).toEqual([0, 0, 1]);
    expect(s.state.seats[1]?.supply.warrior).toBe(before + 3);
    expect(summaryOf(s).day).toEqual({ left: 3, of: 3 });
  });
});

describe('moving', () => {
  test('law 18.2.4: in and out of forests whoever rules, but between clearings only with rule', () => {
    const s = day('thief', 'c1', (x) => {
      put(x, 1, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c5', 3);
      put(x, 0, 'warrior', 'c4', 1);
    });
    const moves = starting(s, 'move:');
    expect(moves).toContain('move:c1:A:thief');
    expect(moves).toContain('move:c1:B:thief');
    expect(moves).toContain('move:c1:c4:thief');
    expect(moves).not.toContain('move:c1:c5:thief');
    s.answer('move:c1:A:thief');
    // A is next to 1, 2, 3 and 4, and to the forests B and C.
    expect(
      starting(s, 'move:')
        .map((x) => x.split(':')[2])
        .toSorted(),
    ).toEqual(['B', 'C', 'c1', 'c2', 'c3', 'c4']);
    expect(left(s)).toBe(3);
  });
  test('law 18.2.5: any number of Skunks go along, and other Captains stay', () => {
    const s = day('thief', 'c1', (x) => {
      put(x, 0, 'warrior', 'c1', 3);
      put(x, 0, 'tinker', 'c1');
    });
    s.answer('move:c1:A:thief', 2);
    expect([warriors(s, 'c1'), camped(s, 'A')]).toEqual([2, 3]);
    expect([where(s, 'thief'), where(s, 'tinker')]).toEqual(['A', 'c1']);
  });
  test('law 18.5.1: four actions, and then only the end of Daylight', () => {
    const s = day('thief', 'A');
    s.answer('move:A:B:thief').answer('move:B:A:thief').answer('move:A:B:thief').answer('move:B:A:thief');
    // Nothing left to do, and no cards in hand.
    expect(s.state.turn.seat).toBe(1);
    expect(summaryOf(s).acting).toBeNull();
    expect(summaryOf(s).captains.find((x) => x.captain === 'thief')).toMatchObject({ isSpent: true });
  });
});

describe('battle', () => {
  const attack = (arrange: Arrange, others?: FactionId[]) =>
    day(
      'thief',
      'c6',
      (x) => {
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'warrior', 'c6', 3);
        arrange(x);
      },
      others,
    );
  test('law 18.2.6: one of those they hit goes to a forest without prisoners, and acclaim is placed', () => {
    const s = attack((x) => {
      loadDice(x, 2, 0);
      camp(x, 1, 'warrior', 'B', 1);
    });
    calm(s.answer('battle:c6:1'));
    expect(s.asked).toEqual(['0 battle.flee']);
    expect(s.options()).toEqual(['C', 'D', 'E', 'G'].map((f) => `flee:1:warrior:${f}`));
    s.answer('flee:1:warrior:D');
    expect(camped(s, 'D', 1)).toBe(1);
    expect(warriors(s, 'c6', 1)).toBe(1);
    // Only the other one was removed.
    expect(s.find('piecesRemoved').flatMap((e) => e.pieces.map((p) => p.count))).toEqual([1]);
    expect(acclaimed(s)).toEqual(['c6']);
    expect(summaryOf(s).prisoners).toEqual([{ seat: 1, count: 2 }]);
  });
  test('law 18.2.6: a battle that a card allows counts as well', () => {
    const s = new Scene(
      ['knaves', 'marquise'],
      (x) => {
        crew(x, TRIO, 'thief');
        put(x, 0, 'thief', 'c6');
        put(x, 1, 'warrior', 'c6', 3);
        loadDice(x, 1, 0);
      },
      (c) => startBattle(c, 0, 1, 'c6'),
      autumnWorld,
    );
    calm(s);
    expect(s.asked).toEqual(['0 battle.flee']);
    s.answer('flee:1:warrior:B');
    expect(camped(s, 'B', 1)).toBe(1);
    expect(acclaimed(s)).toEqual(['c6']);
  });
  test('law 18.2.6: but not one of Skunks alone', () => {
    const s = new Scene(
      ['knaves', 'marquise'],
      (x) => {
        crew(x, TRIO, 'thief');
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'warrior', 'c6', 3);
        put(x, 0, 'thief', 'c1');
        loadDice(x, 1, 0);
      },
      (c) => startBattle(c, 0, 1, 'c6'),
      autumnWorld,
    );
    calm(s);
    expect(acclaimed(s)).toEqual([]);
    expect(warriors(s, 'c6', 1)).toBe(2);
    expect(summaryOf(s).prisoners).toEqual([]);
  });
  test('law 18.2.6: removed as normal if there is no such forest', () => {
    const s = attack((x) => {
      loadDice(x, 1, 0);
      for (const forest of ['B', 'C', 'D', 'E', 'G']) camp(x, 1, 'warrior', forest, 1);
    });
    calm(s.answer('battle:c6:1'));
    expect(s.asked).toEqual(['0 turn.action']);
    expect(warriors(s, 'c6', 1)).toBe(2);
    expect(summaryOf(s).prisoners).toEqual([{ seat: 1, count: 5 }]);
  });
  test('the warlord is nobody to take', () => {
    const s = day(
      'thief',
      'c6',
      (x) => {
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'warlord', 'c6');
        loadDice(x, 1, 0);
        (x.seats[1] as { own: unknown }).own = { mood: 'bitter', looting: null };
      },
      ['hundreds'],
    );
    calm(s.answer('battle:c6:1'));
    expect(warriors(s, 'c6', 1)).toBe(0);
    expect(summaryOf(s).prisoners).toEqual([]);
  });
  test('law 18.2.5: a Captain is only hit once no Skunks are left', () => {
    const hit = new Scene(
      ['knaves', 'marquise'],
      (x) => {
        crew(x, TRIO, null);
        x.turn.seat = 1;
        put(x, 0, 'thief', 'c6');
        put(x, 0, 'warrior', 'c6', 1);
        put(x, 1, 'warrior', 'c6', 4);
        loadDice(x, 1, 0);
      },
      (c) => startBattle(c, 1, 0, 'c6'),
      autumnWorld,
    );
    calm(hit);
    expect([warriors(hit, 'c6'), where(hit, 'thief')]).toEqual([1, 'c6']);
  });
  test('without the Acting Captain there is no acclaim', () => {
    const s = day('thief', 'c6', (x) => {
      put(x, 0, 'warrior', 'c6', 1);
      put(x, 1, 'warrior', 'c6', 4);
      loadDice(x, 2, 2);
    });
    calm(s.answer('battle:c6:1'));
    while (s.asked[0] === '0 battle.flee') s.answer(s.options()[0] as string);
    expect(where(s, 'thief')).toBeNull();
    expect(acclaimed(s)).toEqual([]);
  });
  test('law 18.2.7: whoever removes acclaim chooses where a Skunk appears', () => {
    const s = new Scene(
      ['knaves', 'marquise'],
      (x) => {
        crew(x, TRIO, null);
        put(x, 0, 'acclaim', 'c1');
      },
      (c) => removeAllEnemies(c, 1, ['c1']),
      autumnWorld,
    );
    expect(s.asked).toEqual(['1 knaves.flight']);
    expect(s.options()).toEqual(['forest:A', 'forest:B']);
    s.answer('forest:B');
    expect(camped(s, 'B')).toBe(1);
    expect(score(s, 1)).toBe(1);
  });
});

describe('items', () => {
  test('law 18.5.1.4.1: Dash, twice and whoever rules', () => {
    const s = day('thief', 'c1', (x) => {
      own(x, 'boot');
      put(x, 1, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c5', 3);
      put(x, 1, 'warrior', 'c9', 3);
    });
    s.answer('dash:move:c1:c5:thief');
    expect(down(s)).toEqual(['boot']);
    expect(s.asked).toEqual(['0 knaves.dash']);
    s.answer('dash:move:c5:c9:thief');
    expect(s.asked).toEqual(['0 turn.action']);
    expect([where(s, 'thief'), left(s)]).toEqual(['c9', 3]);
    expect(reason(s, 'dash')).toBe('You have no boot face up.');
  });
  test('law 23.8.2: the Harrier dashes three times', () => {
    const s = day('harrier', 'A', (x) => own(x, 'boot'));
    s.answer('dash:move:A:B:harrier').answer('dash:move:B:D:harrier');
    expect(s.asked).toEqual(['0 knaves.dash']);
    s.answer('stop');
    expect(where(s, 'harrier')).toBe('D');
  });
  test('law 18.5.1.4.2: Assault takes everyone it hits, each to a forest of their own', () => {
    const s = day('thief', 'c6', (x) => {
      own(x, 'sword');
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c6', 4);
      loadDice(x, 3, 0);
    });
    calm(s.answer('assault:battle:c6:1'));
    s.answer('flee:1:warrior:B');
    expect(s.options()).not.toContain('flee:1:warrior:B');
    s.answer('flee:1:warrior:C').answer('flee:1:warrior:D');
    expect(['B', 'C', 'D'].map((f) => camped(s, f, 1))).toEqual([1, 1, 1]);
    expect(s.find('piecesRemoved')).toHaveLength(0);
  });
  test('law 18.5.1.4.3: Skirmish out of a forest, ignoring the first hit', () => {
    const s = day('thief', 'B', (x) => {
      own(x, 'crossbow');
      put(x, 1, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c6', 1);
      loadDice(x, 1, 1);
    });
    expect(starting(s, 'skirmish:')).toEqual(['skirmish:move:B:c1:thief', 'skirmish:move:B:c6:thief']);
    calm(s.answer('skirmish:move:B:c1:thief'));
    s.answer(s.options()[0] as string);
    expect(where(s, 'thief')).toBe('c1');
    expect(acclaimed(s)).toEqual(['c1']);
  });
  test('law 18.5.1.4.3: not from a clearing, except the Scoundrel, who takes every hit then', () => {
    const arrange: Arrange = (x) => {
      own(x, 'crossbow');
      put(x, 0, 'warrior', 'c4', 1);
      put(x, 1, 'warrior', 'c1', 3);
      loadDice(x, 1, 1);
    };
    expect(reason(day('thief', 'c4', arrange), 'skirmish')).toMatch(/begins in a forest/);
    const s = day('scoundrel', 'c4', arrange);
    calm(s.answer('skirmish:move:c4:c1:scoundrel', 0));
    while (s.asked[0] === '0 battle.flee') s.answer(s.options()[0] as string);
    expect(where(s, 'scoundrel')).toBeNull();
  });
  test('law 18.5.1.4.3: with several enemies there, whom to fight is a choice, and the shield shows', () => {
    const s = day(
      'thief',
      'B',
      (x) => {
        own(x, 'crossbow');
        put(x, 1, 'warrior', 'c1', 1);
        put(x, 2, 'warrior', 'c1', 1);
      },
      ['marquise', 'eyrie'],
    );
    s.answer('skirmish:move:B:c1:thief');
    expect(s.asked).toEqual(['0 knaves.charge']);
    expect(s.decision().options[0]?.battle?.shields).toMatchObject({ attacker: 'Skirmish' });
  });
  test('law 18.5.1.4.4: a Captain hit in a Nab gets away, and places no acclaim', () => {
    const s = day('thief', 'c1', (x) => {
      own(x, 'bag');
      put(x, 1, 'warrior', 'c1', 3);
      loadDice(x, 1, 1);
    });
    calm(s.answer('nab:battle:c1:1'));
    // The Captain's own way out comes first, then the prisoner's.
    s.answer('flee:0:thief:A').answer('flee:1:warrior:B');
    expect(where(s, 'thief')).toBe('A');
    expect(acclaimed(s)).toEqual([]);
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('law 18.5.1.4.4: and one who was not hit may move on, after placing acclaim', () => {
    const s = day('thief', 'c1', (x) => {
      own(x, 'bag');
      put(x, 1, 'warrior', 'c1', 3);
      loadDice(x, 1, 0);
    });
    calm(s.answer('nab:battle:c1:1')).answer('flee:1:warrior:A');
    expect(s.asked).toEqual(['0 knaves.away']);
    expect(acclaimed(s)).toEqual(['c1']);
    s.answer('move:c1:B:thief');
    expect(where(s, 'thief')).toBe('B');
  });
  test('law 18.5.1.4.5: Revel, by where the Captain is', () => {
    const first = day('thief', 'c1', (x) => own(x, 'tea', 'tea')).answer('revel');
    expect([warriors(first, 'c1'), acclaimed(first)]).toEqual([2, ['c1']]);
    first.answer('revel');
    expect(warriors(first, 'c1')).toBe(4);
    const woods = day('thief', 'B', (x) => own(x, 'tea')).answer('revel');
    expect(camped(woods, 'B')).toBe(2);
  });
  test('law 18.5.1.4.6: Gift, by where the Captain is', () => {
    const s = day('thief', 'c1', (x) => own(x, 'coins', 'coins')).answer('gift');
    expect([hand(s), acclaimed(s)]).toEqual([1, ['c1']]);
    expect(hand(s.answer('gift'))).toBe(3);
    expect(hand(day('thief', 'B', (x) => own(x, 'coins')).answer('gift'))).toBe(1);
  });
  test('law 18.5.1.4.7: Serve places acclaim, or crafts with all that matches, for points', () => {
    const s = day('thief', 'c1', (x) => {
      own(x, 'hammer', 'hammer');
      for (const at of ['c6', 'c8', 'c3']) put(x, 0, 'acclaim', at);
      deal(x, 0, FOX, FOX3);
    });
    s.answer('serve');
    expect(acclaimed(s)).toContain('c1');
    s.answer('serve');
    expect(s.asked).toEqual(['0 knaves.serve']);
    // An anvil takes one fox, a knapsack one mouse, which doesn't match.
    const crafts = starting(s, 'craft:');
    expect(crafts.every((x) => x.startsWith(`craft:${FOX}`))).toBe(true);
    s.answer(crafts[0] as string);
    expect(score(s)).toBe(2);
    expect(s.state.seats[0]?.items.find((x) => x.id.startsWith('hammer'))).toMatchObject({
      exhausted: false,
    });
    s.answer('done');
    expect(left(s)).toBe(2);
  });
});

describe('Filch', () => {
  test('law 18.5.1.3: craft with the Captain, without points for items, once a turn', () => {
    const s = day('tinker', 'c1', (x) => deal(x, 0, FOX, FOX2));
    s.answer(`craft:${FOX}:captain`);
    expect(score(s)).toBe(0);
    expect(s.state.seats[0]?.items.map((x) => x.item)).toEqual(['hammer']);
    expect(reason(s, 'filch')).toBe('You have filched this turn.');
  });
  test('law 18.5.1.3: or take an item from an enemy who is there', () => {
    const s = day('thief', 'c1', (x) => {
      put(x, 1, 'warrior', 'c1', 1);
      x.seats[1]?.items.push({ id: 'tea-1', item: 'tea', exhausted: false, damaged: false });
    });
    s.answer('take:1:tea-1');
    expect(s.state.seats[1]?.items).toEqual([]);
    expect(s.state.seats[0]?.items).toMatchObject([{ item: 'tea', exhausted: false }]);
    // 23.1.2
    expect(s.asked).toEqual(['0 knaves.thief']);
    s.answer('move:c1:A:thief');
    expect([where(s, 'thief'), left(s)]).toEqual(['A', 3]);
  });
});

describe('Captains', () => {
  test('law 23.2.2: the Tinker draws after a Serve', () => {
    expect(hand(day('tinker', 'c1', (x) => own(x, 'hammer')).answer('serve'))).toBe(1);
  });
  test('law 23.3.2: the Ranger flips anything, once a turn', () => {
    const s = day('ranger', 'c6', (x) => {
      own(x, 'tea', 'boot');
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c6', 6);
      loadDice(x, 0, 0);
    });
    s.answer('trick', ['own-tea-0']);
    expect(s.asked).toEqual(['0 knaves.trick']);
    s.answer('back');
    expect(down(s)).toEqual([]);
    calm(s.answer('trick', ['own-tea-0']).answer('assault:battle:c6:1'));
    expect([down(s), left(s)]).toEqual([['tea'], 3]);
    expect(reason(s, 'trick')).toMatch(/already/);
  });
  test('law 23.4.2 and 23.10.2: the Vagrant and the Cheat', () => {
    const vagrant = day('vagrant', 'B', (x) => own(x, 'boot')).answer('trick');
    expect(vagrant.options()).toEqual(['revel', 'gift', 'back']);
    const cheat = day('cheat', 'B', (x) => own(x, 'tea', 'tea', 'boot'));
    cheat.answer('trick', ['own-tea-0', 'own-boot-2']);
    expect(cheat.options()).toContain('gift');
    cheat.answer('gift');
    expect(down(cheat)).toEqual(['tea', 'boot']);
    expect(reason(cheat, 'trick')).toBe('You have too few items face up.');
  });
  test('law 23.5.2: the Arbiter deals a hit more and takes one more', () => {
    const s = day('arbiter', 'c6', (x) => {
      own(x, 'sword');
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c6', 6);
      loadDice(x, 1, 0);
    });
    s.answer('assault:battle:c6:1');
    while (s.asked[0]?.includes('ambush')) s.answer('decline');
    s.answer('use:faction:arbiter');
    while (s.asked[0] === '0 battle.flee') s.answer(s.options()[0] as string);
    expect([warriors(s, 'c6'), warriors(s, 'c6', 1)]).toEqual([3, 4]);
  });
  test('law 23.12.2: the Jailor ignores a rolled hit and deals one less', () => {
    const s = day('jailor', 'c6', (x) => {
      own(x, 'bag');
      put(x, 0, 'warrior', 'c6', 1);
      put(x, 1, 'warrior', 'c6', 6);
      loadDice(x, 1, 1);
    });
    s.answer('nab:battle:c6:1').answer('use:faction:jailor');
    expect([warriors(s, 'c6'), warriors(s, 'c6', 1)]).toEqual([2, 6]);
  });
  test('law 23.7.2: the Adventurer draws for acclaim at a ruin', () => {
    const at = 'c6';
    const s = day('adventurer', at, (x) => own(x, 'hammer'));
    expect(s.state.board[at]?.ruin).not.toBeNull();
    expect(hand(s.answer('serve'))).toBe(1);
    expect(hand(day('adventurer', 'c1', (x) => own(x, 'hammer')).answer('serve'))).toBe(0);
  });
  test('law 23.9.2: the Ronin may move before an Assault', () => {
    const s = day('ronin', 'A', (x) => {
      own(x, 'sword');
      put(x, 1, 'warrior', 'c2', 1);
      loadDice(x, 1, 0);
    });
    expect(starting(s, 'assault:')).toEqual(['assault:move:A:c2:ronin']);
    calm(s.answer('assault:move:A:c2:ronin'));
    expect(where(s, 'ronin')).toBe('c2');
    // Only one forest is next to it.
    expect(camped(s, 'A', 1)).toBe(1);
  });
  test('law 23.11.2: the Gladiator draws at the start of an Assault', () => {
    const s = day('gladiator', 'c1', (x) => {
      own(x, 'sword');
      put(x, 1, 'warrior', 'c1', 1);
    });
    expect(hand(s.answer('assault:battle:c1:1'))).toBe(1);
  });
});

describe('Evening', () => {
  test('law 18.6.1: a point for every two prisoners, and for every two acclaim', () => {
    const s = from('evening', (x) => {
      camp(x, 1, 'warrior', 'A', 3);
      for (const at of ['c1', 'c2', 'c3', 'c4', 'c5']) put(x, 0, 'acclaim', at);
    });
    expect(s.find('scored').map((e) => [e.reason, e.points])).toEqual([
      ['prisoners', 1],
      ['acclaim', 2],
    ]);
  });
  test('law 18.6.2: a Skunk for a matching card, once at each acclaim', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'acclaim', 'c1');
      put(x, 0, 'acclaim', 'c3');
      deal(x, 0, FOX, FOX2, MOUSE);
    });
    expect(starting(s, 'protect:')).toEqual([
      `protect:c1:${FOX}`,
      `protect:c1:${FOX2}`,
      `protect:c3:${MOUSE}`,
    ]);
    s.answer(`protect:c1:${FOX}`);
    expect(warriors(s, 'c1')).toBe(1);
    expect(starting(s, 'protect:')).toEqual([`protect:c3:${MOUSE}`]);
  });
  const rest = (arrange: Arrange, spent: Captain[] = TRIO, others?: FactionId[]) =>
    from(
      'evening',
      (x) => {
        crew(x, TRIO, null, spent);
        own(x, 'boot');
        (x.seats[0]?.items[0] as { exhausted: boolean }).exhausted = true;
        arrange(x);
      },
      others,
    );
  test('law 18.6.3: once all three have acted, cards and items turn up again', () => {
    const s = rest(() => {});
    expect(down(s)).toEqual([]);
    expect(summaryOf(s).captains.map((x) => x.isSpent)).toEqual([false, false, false]);
    expect(down(rest(() => {}, ['thief', 'tinker']))).toEqual(['boot']);
  });
  test('law 18.6.3: whoever has the most prisoners frees those around one clearing', () => {
    const s = rest(
      (x) => {
        camp(x, 1, 'warrior', 'A', 1);
        camp(x, 1, 'warrior', 'B', 2);
        camp(x, 1, 'warrior', 'F', 1);
        camp(x, 2, 'warrior', 'D', 1);
      },
      TRIO,
      ['marquise', 'eyrie'],
    );
    expect(s.asked).toEqual(['1 knaves.release']);
    s.answer('free:c1');
    expect(warriors(s, 'c1', 1)).toBe(3);
    expect(['A', 'B', 'F'].map((f) => camped(s, f, 1))).toEqual([0, 0, 1]);
  });
  test('law 18.6.3: with a tie, the Knaves choose who', () => {
    const s = rest(
      (x) => {
        camp(x, 1, 'warrior', 'A', 1);
        camp(x, 2, 'warrior', 'D', 1);
      },
      TRIO,
      ['marquise', 'eyrie'],
    );
    expect(s.asked).toEqual(['0 knaves.tie']);
    s.answer('release:2');
    expect(s.asked).toEqual(['2 knaves.release']);
    s.answer('decline');
    expect(camped(s, 'D', 2)).toBe(1);
  });
});
