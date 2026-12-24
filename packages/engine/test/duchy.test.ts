import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type { CardId, ClearingId, DuchySummary, FactionId, GameState, Phase, Seat } from '../src/index.ts';
import { adjacentTo, mayMove, removeAllEnemies, ruledBy, rulerOf, warriorsAt } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, craftFor, deal, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. */
type Arrange = (s: GameState) => void;
const own = (s: GameState) => s.seats[0]?.own as { swayed: string[]; lost: Record<string, number> };

/** From the start of a phase of the Duchy's turn, in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise']) =>
  new Scene(
    ['duchy', ...others],
    (s) => {
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
/** The same, but the assembly is over. */
const parliament = (arrange: Arrange) => from('daylight', arrange).answer('end');
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string, note?: string) =>
  s.decision().unavailable.find((u) => u.action === action && u.note === note)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const pile = (s: Scene) => s.state.seats[0]?.piles.revealed;
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as DuchySummary;

const FOX = ['anvil-fox-1', 'foxfolk-steel-fox-1', 'stand-and-deliver-fox-1'];
const [RABBIT, MOUSE, BIRD] = ['cobbler-rabbit-1', 'root-tea-mouse-1', 'sappers-bird-1'] as const;
const [FOX1, FOX2, FOX3] = FOX as [CardId, CardId, CardId];

describe('setup', () => {
  test('law 12.3: 20 warriors, 3 tunnels, 3 citadels and 3 markets', () => {
    expect(factions.find((f) => f.id === 'duchy')?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 20 },
      tunnel: { kind: 'token', count: 3 },
      citadel: { kind: 'building', count: 3 },
      market: { kind: 'building', count: 3 },
    });
  });
  test('law 12.3.3: opposite the Marquise, with 2 warriors there and in each clearing next to it', () => {
    const s = new Scene(
      ['marquise', 'duchy'],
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
    while (s.asked[0]?.startsWith('0 marquise')) s.answer(s.options()[0] as string);
    const home = s.state.seats[1]?.home as ClearingId;
    expect(home).toBe('c12');
    expect(s.state.board[home]?.tokens).toEqual([{ seat: 1, name: 'tunnel' }]);
    for (const at of [home, ...adjacentTo(s.g, home)]) expect(warriors(s, at, 1)).toBe(2);
    expect(warriors(s, 'burrow', 1)).toBe(0);
  });
});

describe('the Burrow', () => {
  test('law 12.2.2: next to every tunnel, for the Duchy alone, who always rule it', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'tunnel', 'c6');
      put(x, 0, 'tunnel', 'c9');
      put(x, 1, 'warrior', 'c6', 5);
    });
    expect(adjacentTo(s.g, 'burrow', 0)).toEqual(['c6', 'c9']);
    expect(adjacentTo(s.g, 'c6', 0)).toContain('burrow');
    expect(adjacentTo(s.g, 'c6', 1)).not.toContain('burrow');
    expect(adjacentTo(s.g, 'c7', 0)).not.toContain('burrow');
    expect(mayMove(s.g, 1, 'c6', 'burrow')).toBe(false);
    expect(rulerOf(s.g, 'burrow')).toBe(0);
    expect(ruledBy(s.g, 0)).toEqual(['burrow']);
  });
  test('law 12.2.2: warriors leave and enter it where others rule', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'tunnel', 'c6');
      put(x, 0, 'warrior', 'burrow', 3);
      put(x, 0, 'warrior', 'c6', 1);
      put(x, 1, 'warrior', 'c6', 5);
    });
    expect(starting(s, 'move:')).toEqual(expect.arrayContaining(['move:burrow:c6', 'move:c6:burrow']));
    s.answer('move:burrow:c6', 2).answer('move:c6:burrow', 3);
    expect(warriors(s, 'burrow')).toBe(4);
  });
  test('everyone sees who is in it', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'tunnel', 'c6');
      put(x, 0, 'warrior', 'burrow', 3);
    });
    for (const viewer of [0, 1, null])
      expect(s.view(viewer).ownClearings).toEqual([{ id: 'burrow', seat: 0, warriors: 3, nextTo: ['c6'] }]);
  });
  test('our ruling: Royal Claim counts it, and the Tax Collector does not reach it', () => {
    const claim = from('birdsong', (x) => {
      craftFor(x, 0, 'royal-claim-bird-1');
      put(x, 0, 'warrior', 'c6');
    });
    expect(claim.decision().options.find((o) => o.id !== 'continue')?.label).toBe(
      'Royal Claim: Score 2 points',
    );
    const tax = from('daylight', (x) => {
      craftFor(x, 0, 'tax-collector-fox-1');
      put(x, 0, 'warrior', 'burrow', 2);
      put(x, 0, 'warrior', 'c6');
    });
    expect(tax.decision().options.filter((o) => o.action.startsWith('use'))).toHaveLength(1);
  });
});

describe('birdsong', () => {
  test('law 12.4: one warrior, and one for each icon that the citadels uncover', () => {
    const placed = (citadels: number) =>
      warriors(
        from('birdsong', (x) => {
          for (const at of ['c1', 'c6', 'c8'].slice(0, citadels)) put(x, 0, 'citadel', at);
        }),
        'burrow',
      );
    expect([0, 1, 2, 3].map(placed)).toEqual([1, 2, 4, 6]);
  });
});

describe('assembly', () => {
  test('law 12.5.1: two actions, then the ministers', () => {
    const s = from('daylight', () => {});
    expect(summaryOf(s).turn).toEqual({ actionsLeft: 2, worked: [] });
    s.answer('recruit').answer('recruit');
    expect(warriors(s, 'burrow')).toBe(2);
    expect(s.options()).toEqual(['end']);
    expect(summaryOf(s).turn?.actionsLeft).toBe(0);
  });
  test('law 12.5.1.1: a matching card is shown, to build where they rule. It cannot be shown twice', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, FOX1, RABBIT);
      put(x, 0, 'warrior', 'c6');
      put(x, 0, 'warrior', 'c5');
      put(x, 0, 'warrior', 'c8');
      put(x, 1, 'warrior', 'c8');
    });
    expect(starting(s, 'build:')).toEqual([`build:citadel:c6:${FOX1}`, `build:market:c6:${FOX1}`]);
    s.answer(`build:citadel:c6:${FOX1}`);
    expect(s.state.board.c6?.buildings).toContainEqual({ seat: 0, name: 'citadel' });
    expect(pile(s)).toEqual([FOX1]);
    expect(s.sentTo(1)).toContain(FOX1);
    expect(starting(s, 'build:')).toEqual([]);
  });
  test('law 12.5.1.5: a spent card digs a tunnel, and up to four come out of the Burrow', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, FOX1, BIRD);
      put(x, 0, 'tunnel', 'c1');
      put(x, 0, 'warrior', 'burrow', 6);
    });
    expect(starting(s, `dig:`).filter((o) => o.endsWith(FOX1))).toEqual(
      ['c6', 'c8', 'c10'].map((at) => `dig:${at}:${FOX1}`),
    );
    expect(starting(s, 'dig:').filter((o) => o.endsWith(BIRD))).toHaveLength(11);
    expect(s.decision().options.find((o) => o.action === 'dig')?.param).toEqual({
      type: 'count',
      min: 1,
      max: 4,
    });
    s.answer(`dig:c6:${FOX1}`, 4);
    expect(warriors(s, 'c6')).toBe(4);
    expect(s.state.discard).toEqual([FOX1]);
  });
  test('law 12.2.4: with all three on the map, one of them moves', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, FOX1);
      for (const at of ['c1', 'c2', 'c3']) put(x, 0, 'tunnel', at);
    });
    s.answer(`dig:c6:${FOX1}:c2`);
    expect(['c1', 'c2', 'c3', 'c6'].map((at) => s.state.board[at]?.tokens.length)).toEqual([1, 0, 1, 1]);
    expect(score(s)).toBe(0);
  });
});

describe('parliament', () => {
  const swayed = (s: GameState, ...ministers: string[]) => own(s).swayed.push(...ministers);

  test('law 12.5.2: each minister once, and nothing is lost by going back first', () => {
    const s = parliament((x) => {
      swayed(x, 'marshal', 'captain');
      put(x, 0, 'warrior', 'c6', 2);
    });
    expect(reason(s, 'minister', 'Captain')).toMatch(/share a clearing/);
    s.answer('minister:marshal').answer('back').answer('minister:marshal').answer('move:c6:c4', 1);
    expect(starting(s, 'minister:')).toEqual([]);
    expect(reason(s, 'minister', 'Marshal')).toMatch(/already acted/);
    expect(summaryOf(s).turn?.worked).toEqual(['marshal']);
  });
  test('law 12.5.2.1: the Foremole builds with any card', () => {
    const s = parliament((x) => {
      swayed(x, 'foremole');
      deal(x, 0, MOUSE);
      put(x, 0, 'warrior', 'c6');
    }).answer('minister:foremole');
    s.answer(`build:market:c6:${MOUSE}`);
    expect(s.state.board.c6?.buildings).toContainEqual({ seat: 0, name: 'market' });
    expect(pile(s)).toEqual([MOUSE]);
  });
  test('law 12.5.2.4: the Brigadier takes up to two of the same kind', () => {
    const s = parliament((x) => {
      swayed(x, 'brigadier');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6');
    }).answer('minister:brigadier');
    expect(starting(s, 'battle:')).toHaveLength(1);
    s.answer('move:c6:c4', 1);
    expect(s.asked).toEqual(['0 duchy.again']);
    expect(starting(s, 'battle:')).toEqual([]);
    s.answer('done');
    expect(summaryOf(s).turn?.worked).toEqual(['brigadier']);
  });
  test('law 12.5.2.5: the Banker scores a point for each card of one suit, birds included', () => {
    const s = parliament((x) => {
      swayed(x, 'banker');
      deal(x, 0, FOX1, FOX2, BIRD, MOUSE);
    }).answer('minister:banker');
    expect(s.options()).toEqual(['bank', 'back']);
    expect(() => s.answer('bank', [])).toThrow();
    expect(() => s.answer('bank', [FOX1, MOUSE])).toThrow();
    expect(() => s.answer('bank', [FOX1, FOX2, BIRD, MOUSE])).toThrow();
    s.answer('bank', [FOX1, FOX2, BIRD]);
    expect(score(s)).toBe(3);
    expect(s.state.hands[0]).toEqual([MOUSE]);
  });
  test('law 12.5.2.6: the Mayor takes the action of a squire or noble, who can act as well', () => {
    const s = parliament((x) => {
      swayed(x, 'marshal', 'mayor', 'earl');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 0, 'citadel', 'c1');
    });
    s.answer('minister:marshal').answer('move:c6:c4', 1);
    s.answer('minister:mayor');
    expect(s.options()).toEqual(['minister:marshal', 'back']);
    s.answer('minister:marshal').answer('move:c6:c4', 1);
    expect(warriors(s, 'c4')).toBe(2);
    expect(summaryOf(s).turn?.worked).toEqual(['marshal', 'mayor']);
    expect(starting(s, 'minister:')).toEqual(['minister:earl']);
  });
  test('law 12.5.2.7 to 12.5.2.9: what the lords score', () => {
    const s = parliament((x) => {
      swayed(x, 'duchess', 'baron', 'earl');
      for (const at of ['c1', 'c2', 'c3']) put(x, 0, 'tunnel', at);
      for (const at of ['c1', 'c2', 'c3']) put(x, 0, 'market', at);
      put(x, 0, 'citadel', 'c5');
    });
    s.answer('minister:duchess');
    expect(score(s)).toBe(2);
    s.answer('minister:baron');
    expect(score(s)).toBe(5);
    s.answer('minister:earl');
    expect(score(s)).toBe(6);
  });
  test('law 12.5.2.7: the Duchess needs all three tunnels', () => {
    const s = parliament((x) => {
      swayed(x, 'duchess');
      put(x, 0, 'tunnel', 'c1');
    });
    expect(reason(s, 'minister', 'Duchess of Mud')).toMatch(/Not all three/);
  });
});

describe('swaying', () => {
  const swaying = (cards: CardId[], places: ClearingId[], more: Arrange = () => {}) =>
    parliament((x) => {
      deal(x, 0, ...cards);
      for (const at of places) put(x, 0, 'warrior', at);
      more(x);
    });
  test('law 12.5.3: cards for matching clearings, the points under the crown, and one minister a turn', () => {
    const s = swaying([FOX1, MOUSE, RABBIT], ['c6', 'c5']);
    expect(starting(s, 'sway:')).toEqual(['sway:foremole', 'sway:captain', 'sway:marshal']);
    expect(s.decision().options[0]?.param).toEqual({ type: 'subset', size: 2, of: [FOX1, MOUSE] });
    expect(reason(s, 'sway', 'Banker')).toMatch(/you can only show 2/);
    expect(reason(s, 'sway', 'Earl of Stone')).toMatch(/It takes 4 cards, and you have 3/);
    s.answer('sway:captain', [FOX1, MOUSE]);
    expect(score(s)).toBe(1);
    expect(summaryOf(s).swayed).toEqual(['captain']);
    expect(summaryOf(s).crowns.squire).toEqual({ left: 2, lost: 0 });
    expect(s.options()).toEqual(['end']);
  });
  test('law 12.5.3.2: each clearing lets them reveal one card, and a bird takes one too', () => {
    const s = swaying([FOX1, FOX2, FOX3, BIRD], ['c6', 'c5']);
    expect(s.decision().options[0]?.param).toMatchObject({ size: 2, of: [FOX1, FOX2, FOX3, BIRD] });
    expect(() => s.answer('sway:captain', [FOX1, FOX2])).toThrow();
    s.answer('sway:captain', [FOX1, BIRD]);
    expect(pile(s)).toEqual([FOX1, BIRD]);
  });
  test('law 12.5.3.2: birds alone need as many clearings, and the Burrow is none of them', () => {
    const s = swaying([BIRD, 'armorers-bird-1'], ['c6', 'burrow']);
    expect(starting(s, 'sway:')).toEqual([]);
  });
  test('law 12.5.3: nobles score 2 and lords 3', () => {
    const cards = [FOX1, MOUSE, RABBIT, BIRD];
    const places = ['c6', 'c5', 'c4', 'c2'];
    expect(score(swaying(cards, places).answer('sway:mayor', cards.slice(0, 3)))).toBe(2);
    expect(score(swaying(cards, places).answer('sway:earl', cards))).toBe(3);
  });
  test('law 12.5.3.1: without a crown of that rank, nobody can be swayed', () => {
    const s = swaying([FOX1, MOUSE], ['c6', 'c5'], (x) => Object.assign(own(x).lost, { squire: 3 }));
    expect(reason(s, 'sway', 'Captain')).toMatch(/no crown left for a squire/);
  });
});

describe('evening', () => {
  test('law 12.6.1: birds that were shown are discarded, the others come back', () => {
    const s = from('evening', (x) => {
      x.seats[0]?.piles.revealed?.push(
        ...[FOX1, BIRD].map((card) => x.deck.splice(x.deck.indexOf(card), 1)[0] as string),
      );
    });
    expect(s.state.hands[0]).toEqual([FOX1]);
    expect(s.state.discard).toEqual([BIRD]);
  });
  test('law 12.6.2 and 12.6.3: citadels and markets craft, and markets draw cards', () => {
    const s = from('evening', (x) => {
      deal(x, 0, FOX1);
      put(x, 0, 'market', 'c6');
      put(x, 0, 'market', 'c1');
    });
    s.answer(starting(s, 'craft:')[0] as string);
    expect(score(s)).toBeGreaterThan(0);
    if (s.asked[0]?.startsWith('0')) s.answer('end');
    expect(s.state.hands[0]).toHaveLength(3);
  });
});

describe('the Price of Failure', () => {
  const failing = (ministers: string[], arrange: Arrange) =>
    new Scene(
      ['duchy', 'marquise'],
      (x) => {
        own(x).swayed.push(...ministers);
        deal(x, 0, FOX1, FOX2);
        arrange(x);
      },
      (c) => removeAllEnemies(c, 1, ['c1', 'c6']),
      autumnWorld,
    );
  const twoBuildings: Arrange = (x) => {
    put(x, 0, 'citadel', 'c6');
    put(x, 0, 'market', 'c1');
  };
  test('law 12.2.3: once, the most senior minister goes with their crown, and a random card', () => {
    const s = failing(['captain', 'mayor'], twoBuildings);
    expect(summaryOf(s).swayed).toEqual(['captain']);
    expect(summaryOf(s).crowns.noble).toEqual({ left: 2, lost: 1 });
    expect(s.state.hands[0]).toHaveLength(1);
    expect(score(s, 1)).toBe(2);
  });
  test('law 12.2.3: they choose among several of that rank', () => {
    const s = failing(['captain', 'marshal'], twoBuildings);
    expect(s.asked).toEqual(['0 duchy.failure']);
    s.answer('lose:captain');
    expect(summaryOf(s).swayed).toEqual(['marshal']);
  });
  test('law 12.2.3: a tunnel or warrior costs nothing more', () => {
    const s = failing(['captain'], (x) => {
      put(x, 0, 'tunnel', 'c6');
      put(x, 0, 'warrior', 'c6');
    });
    expect(summaryOf(s).swayed).toEqual(['captain']);
    expect(s.state.hands[0]).toHaveLength(2);
  });
  test('law 12.2.3: without ministers, only the card', () => {
    expect(failing([], twoBuildings).state.hands[0]).toHaveLength(1);
  });
});
