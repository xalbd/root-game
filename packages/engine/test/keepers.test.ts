import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import {
  type CardId,
  type ClearingId,
  type FactionId,
  type ForestId,
  type GameState,
  getMap,
  type KeepersSummary,
  type Phase,
  type Relic,
  type Seat,
  type Slot,
} from '../src/index.ts';
import { startBattle, warriorsAt } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, deal, loadDice, pull, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. Forest B touches 1, 4, 5 and 6. */
type Arrange = (s: GameState) => void;

/** From the start of a phase of one player's turn. The Keepers sit in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], turn: Seat = 0) =>
  new Scene(
    ['keepers', ...others],
    (s) => {
      s.turn.seat = turn;
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
/** Straight into a battle in c6. */
const fight = (arrange: Arrange, attacker: Seat = 0) =>
  new Scene(
    ['keepers', 'marquise'],
    (s) => {
      s.turn.seat = attacker;
      arrange(s);
    },
    (c) => startBattle(c, attacker, attacker === 0 ? 1 : 0, 'c6'),
    autumnWorld,
  );

type Own = {
  retainers: Record<Slot, number>;
  found: Record<Relic, number[]>;
  recovered: Record<Relic, number[]>;
};
const ownIn = (s: GameState) => s.seats[0]?.own as unknown as Own;
const bury = (s: GameState, forest: ForestId, ...names: string[]) => {
  const supply = s.seats[0]?.supply ?? {};
  for (const name of names) {
    supply[name] = (supply[name] ?? 0) - 1;
    s.forests = { ...s.forests, [forest]: [...(s.forests?.[forest] ?? []), { seat: 0, name }] };
  }
};
/** Only cards that are named act, so that the tests stay short. */
const retinue = (
  s: GameState,
  cards: Partial<Record<Slot, CardId[]>>,
  retainers: Partial<Record<Slot, number>> = {},
) => {
  ownIn(s).retainers = { move: 0, delve: 0, recover: 0, ...retainers };
  for (const [slot, ids] of Object.entries(cards)) s.seats[0]?.piles[slot]?.push(...pull(s, ids));
};
/** So that the next relic of this type is worth what is left. */
const allFoundBut = (s: GameState, relic: Relic, value: number) => {
  const values = [1, 2, 3, 3];
  values.splice(values.indexOf(value), 1);
  ownIn(s).found[relic] = values;
};

const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const option = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id);
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const tokens = (s: Scene, at: ClearingId) => s.state.board[at]?.tokens.map((t) => t.name);
const buildings = (s: Scene, at: ClearingId) => s.state.board[at]?.buildings.map((t) => t.name);
const inForest = (s: Scene, forest: ForestId) => (s.state.forests?.[forest] ?? []).map((t) => t.name);
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as KeepersSummary;
const pile = (s: Scene, slot: Slot) => s.state.seats[0]?.piles[slot];

const [FOX, FOX2, MOUSE, BIRD] = [
  'anvil-fox-1',
  'foxfolk-steel-fox-1',
  'root-tea-mouse-1',
  'armorers-bird-1',
] as const;

describe('setup', () => {
  test('law 15.2.1, 15.2.2 and 15.3.2', () => {
    expect(factions.find((f) => f.id === 'keepers')?.pieces).toMatchObject({
      warrior: { count: 15 },
      figure: { kind: 'token', count: 4 },
      'jewelry-1': { count: 1 },
      'tablet-3': { count: 2 },
      'way-figure-tablet': { kind: 'building', count: 1 },
      'way-tablet-figure': { kind: 'building', count: 1 },
    });
  });
  test('law 15.3: opposite the Marquise, next along the edge, and twelve relics in the forests', () => {
    const s = new Scene(
      ['keepers', 'marquise'],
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
    expect(warriors(s, 'c12')).toBe(4);
    // Not c7, which is not on the edge.
    expect(s.decision().options.map((o) => o.to)).toEqual([
      { at: 'clearing', clearing: 'c8' },
      { at: 'clearing', clearing: 'c11' },
    ]);
    s.answer(s.options()[0] as string);
    expect(warriors(s, 'c8')).toBe(4);
    const counts = getMap('autumn').forests.map(({ id }) => inForest(s, id).length);
    expect(counts.reduce((a, b) => a + b)).toBe(12);
    // C, E and F touch those clearings.
    expect([counts[2], counts[4], counts[5]]).toEqual([1, 1, 1]);
    expect([counts[0], counts[1], counts[3], counts[6]].toSorted()).toEqual([2, 2, 2, 3]);
    expect(
      Object.values(s.state.forests ?? {})
        .flat()
        .every((t) => !t.name.includes('-')),
    ).toBe(true);
    expect(summaryOf(s).retainers).toEqual({ move: 1, delve: 1, recover: 1 });
  });
});

describe('Birdsong', () => {
  test('law 15.4.1: a warrior becomes a waystation, either side up, once in each clearing', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warrior', 'c6', 3);
      deal(x, 0, FOX);
    });
    expect(starting(s, 'encamp:c6')).toHaveLength(6);
    s.answer('encamp:c6:way-tablet-figure');
    expect(buildings(s, 'c6')).toEqual(['way-tablet-figure']);
    expect(warriors(s, 'c6')).toBe(2);
    expect(reason(s, 'encamp')).toBe('You have encamped wherever you have warriors.');
  });
  test('law 15.4.1: a waystation has two sides, but is one piece', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warrior', 'c7', 3);
      put(x, 0, 'way-tablet-figure', 'c6');
    });
    expect(starting(s, 'encamp:c7')).toHaveLength(4);
  });
  test('law 15.4.1: with nothing on the map, they come back at its edge', () => {
    const s = from('birdsong', (x) => deal(x, 0, FOX));
    expect(starting(s, 'encamp:c6')).toEqual([]);
    s.answer('encamp:c1:way-figure-tablet');
    expect(buildings(s, 'c1')).toEqual(['way-figure-tablet']);
    expect(warriors(s, 'c1')).toBe(1);
  });
  test('law 15.4.2: decamping ends encamping', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 0, 'way-figure-tablet', 'c7');
      deal(x, 0, FOX);
    });
    s.answer('decamp:c7:way-figure-tablet');
    expect(warriors(s, 'c7')).toBe(1);
    expect(buildings(s, 'c7')).toEqual([]);
    expect(starting(s, 'encamp')).toEqual([]);
  });
  test('law 15.4.3: two warriors for each card that matches', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'way-figure-tablet', 'c6');
      deal(x, 0, FOX, BIRD, MOUSE);
    });
    expect(starting(s, 'recruit')).toEqual([`recruit:c6:${FOX}`, `recruit:c6:${BIRD}`]);
    s.answer(`recruit:c6:${FOX}`).answer(`recruit:c6:${BIRD}`);
    expect(warriors(s, 'c6')).toBe(4);
    expect(s.state.discard).toEqual([FOX, BIRD]);
    expect(starting(s, 'decamp')).toEqual([]);
  });
});

describe('Daylight', () => {
  test('law 15.2.3: waystations craft with the suit of their clearing', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'way-figure-tablet', 'c6');
      deal(x, 0, FOX);
    });
    s.answer(`craft:${FOX}:way-figure-tablet:c6:0`);
    expect(score(s)).toBe(2);
  });
  test('law 15.5.2: column by column, each card once, and only where the suit fits', () => {
    const s = from('daylight', (x) => {
      retinue(x, { move: [FOX, FOX2], recover: [MOUSE] });
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 0, 'warrior', 'c7', 2);
    });
    // Cards of one suit do the same.
    expect(starting(s, 'act').every((o) => o.startsWith(`act:${FOX}:move:c6`))).toBe(true);
    s.answer(`act:${FOX}:move:c6:c5`, 1);
    expect(starting(s, 'act').every((o) => o.startsWith(`act:${FOX2}:move:c6`))).toBe(true);
    expect(summaryOf(s).day).toEqual({ slot: 'move', cards: [FOX], retainers: 0 });
    s.answer(`act:${FOX2}:move:c6:c5`, 1);
    // Nothing is in the second column.
    expect(summaryOf(s).day?.slot).toBe('recover');
    expect(s.options()).toContain(`act:${MOUSE}:move:c7:c12`);
  });
  test('law 15.2.4: relics go along, up to one with each warrior', () => {
    const s = from('daylight', (x) => {
      retinue(x, {}, { move: 1 });
      put(x, 0, 'warrior', 'c6', 3);
      for (const name of ['figure-1', 'tablet-3', 'tablet-3']) put(x, 0, name, 'c6');
    });
    s.answer('act:retainer:move:c6:c5', 2);
    expect(s.decision().options[0]?.param).toMatchObject({
      min: 1,
      total: 2,
      max: { 'figure-1': 1, 'tablet-3': 2 },
    });
    s.answer('carry', { 'tablet-3': 2 });
    expect(tokens(s, 'c5')).toEqual(['tablet-3', 'tablet-3']);
    expect(tokens(s, 'c6')).toEqual(['figure-1']);
    expect(warriors(s, 'c5')).toBe(2);
  });
  const digging = (x: GameState, value: number) => {
    retinue(x, { delve: [FOX] });
    bury(x, 'B', 'figure');
    allFoundBut(x, 'figure', value);
    put(x, 0, 'warrior', 'c6', 2);
  };
  test('law 15.5.2.2.2: the card stays if they rule enough clearings around the forest', () => {
    const s = from('daylight', (x) => digging(x, 1));
    expect(option(s, `act:${FOX}:delve:c6:B:figure`)?.consequences).toBeUndefined();
    s.answer(`act:${FOX}:delve:c6:B:figure`);
    expect(tokens(s, 'c6')).toEqual(['figure-1']);
    expect(inForest(s, 'B')).toEqual([]);
    expect(pile(s, 'delve')).toEqual([FOX]);
  });
  test('law 15.5.2.2.2: the card is discarded if they rule fewer than the relic is worth', () => {
    const s = from('daylight', (x) => digging(x, 3));
    expect(option(s, `act:${FOX}:delve:c6:B:figure`)?.consequences?.[0]).toContain('is discarded');
    s.answer(`act:${FOX}:delve:c6:B:figure`);
    expect(tokens(s, 'c6')).toEqual(['figure-3']);
    expect(pile(s, 'delve')).toEqual([]);
    expect(s.state.discard).toEqual([FOX]);
  });
  test('law 15.5.2.2: they must battle first, and may delve if they rule the clearing afterwards', () => {
    const s = from('daylight', (x) => {
      digging(x, 1);
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6', 1);
      loadDice(x, 1, 0);
    });
    expect(starting(s, 'act')).toEqual([`act:${FOX}:battle:c6:1`]);
    s.answer(`act:${FOX}:battle:c6:1`);
    expect(s.asked).toEqual(['0 keepers.delve']);
    s.answer('delve:c6:B:figure');
    expect(tokens(s, 'c6')).toEqual(['figure-1']);
  });
  test('law 15.5.2.2: a retainer that is discarded is gone for good', () => {
    const s = from('daylight', (x) => {
      digging(x, 3);
      retinue(x, {}, { delve: 2 });
      put(x, 0, 'warrior', 'c5');
      bury(x, 'D', 'figure-3');
    });
    s.answer('act:retainer:delve:c6:B:figure');
    expect(summaryOf(s).retainers.delve).toBe(1);
    // The fox card and the other one can still act.
    expect(s.decision().prompt).toContain('2 left');
  });
  const holding = (x: GameState) => {
    retinue(x, { recover: [FOX] });
    put(x, 0, 'warrior', 'c6', 2);
    put(x, 0, 'way-figure-tablet', 'c6');
  };
  test('law 15.5.2.3: points for the relic, and again as long as the card stays', () => {
    const s = from('daylight', (x) => {
      holding(x);
      put(x, 0, 'warrior', 'c8', 2);
      for (const name of ['figure-1', 'figure-2', 'tablet-2']) put(x, 0, name, 'c6');
    });
    // The tablet needs a waystation that shows tablets.
    expect(starting(s, `act:${FOX}:recover`)).toEqual([
      `act:${FOX}:recover:c6:figure-1`,
      `act:${FOX}:recover:c6:figure-2`,
    ]);
    s.answer(`act:${FOX}:recover:c6:figure-1`);
    expect(s.asked).toEqual(['0 keepers.recover']);
    s.answer('recover:c6:figure-2');
    expect(score(s)).toBe(3);
    expect(summaryOf(s).recovered.figure).toEqual([1, 2]);
    expect(tokens(s, 'c6')).toEqual(['tablet-2']);
    expect(pile(s, 'recover')).toEqual([FOX]);
  });
  test('law 15.5.2.3.2 and 15.5.2.3.3: a full set scores two more, and too few clearings end it', () => {
    const s = from('daylight', (x) => {
      holding(x);
      ownIn(x).recovered = { figure: [], tablet: [1], jewelry: [2, 3] };
      for (const name of ['figure-3', 'figure-1']) put(x, 0, name, 'c6');
    });
    const o = option(s, `act:${FOX}:recover:c6:figure-3`);
    expect(o?.points).toBe(5);
    expect(o?.consequences?.[0]).toMatch(/^You rule 1 fox clearing, fewer/);
    s.answer(`act:${FOX}:recover:c6:figure-3`);
    expect(score(s)).toBe(5);
    expect(s.asked).not.toContain('0 keepers.recover');
    expect(s.state.discard).toEqual([FOX]);
  });
});

describe('Evening', () => {
  test('law 15.6.1: one warrior leaves every clearing with four or more', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'warrior', 'c6', 5);
      put(x, 0, 'warrior', 'c7', 4);
      put(x, 0, 'warrior', 'c1', 3);
    });
    expect([warriors(s, 'c6'), warriors(s, 'c7'), warriors(s, 'c1')]).toEqual([4, 3, 3]);
  });
  test('law 15.6.2: any number of cards, but then no shift, and never more than ten', () => {
    const s = from('evening', (x) => {
      deal(x, 0, FOX, FOX2, MOUSE);
      retinue(x, { move: x.deck.slice(0, 8) });
    });
    expect(starting(s, 'shift').length).toBeGreaterThan(0);
    s.answer(`add:delve:${FOX}`);
    expect(starting(s, 'shift')).toEqual([]);
    s.answer(`add:recover:${MOUSE}`);
    expect(reason(s, 'addToRetinue')).toBe('Your Retinue is full, with 10 cards.');
    expect(pile(s, 'delve')).toEqual([FOX]);
  });
  test('law 15.6.2: or one card is shifted, also a Faithful Retainer', () => {
    const s = from('evening', (x) => {
      retinue(x, { move: [FOX] }, { move: 1 });
      deal(x, 0, MOUSE);
    });
    s.answer('shift:move:recover:retainer');
    expect(summaryOf(s).retainers).toEqual({ move: 0, delve: 0, recover: 1 });
    expect([...starting(s, 'add'), ...starting(s, 'shift')]).toEqual([]);
  });
  test('law 15.6.3: a card, and one for each waystation on the map', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'way-figure-tablet', 'c6');
      put(x, 0, 'way-jewelry-tablet', 'c7');
    });
    expect(summaryOf(s).draw).toBe(3);
    while (s.state.turn.seat === 0) s.answer('end');
    expect(s.state.hands[0]).toHaveLength(3);
  });
});

describe('battle', () => {
  test('law 15.2.4: with a relic and a warrior there, the first hit is ignored', () => {
    const s = fight((x) => {
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 0, 'figure-1', 'c6');
      put(x, 1, 'warrior', 'c6', 3);
      loadDice(x, 2, 2);
    });
    expect(warriors(s, 'c6')).toBe(2);
    expect(warriors(s, 'c6', 1)).toBe(1);
  });
  test('law 15.2.5: a relic is worth one point more, and the enemy puts it into a forest, face up', () => {
    const s = fight((x) => {
      put(x, 0, 'figure-3', 'c6');
      put(x, 1, 'warrior', 'c6', 3);
      loadDice(x, 0, 0);
    }, 1);
    expect(score(s, 1)).toBe(2);
    expect(s.asked).toEqual(['1 keepers.trophy']);
    expect(s.options()).toHaveLength(7);
    s.answer('trophy:G');
    expect(inForest(s, 'G')).toEqual(['figure-3']);
    expect(tokens(s, 'c6')).toEqual([]);
  });
});
