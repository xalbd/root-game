import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type { ClearingId, FactionId, GameState, MarquiseSummary, Phase, Seat } from '../src/index.ts';
import {
  buildingsAt,
  canPlace,
  inSupply,
  moveOptions,
  payPieces,
  placePieces,
  placesOf,
  removeAllEnemies,
  removePieces,
  startBattle,
  takeMove,
  tokensAt,
  warriorsAt,
} from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { craftFor, deal, loadDice, put, Scene } from './scene.ts';

/*
 * The test map, with the open slots of each clearing. All of these are connected to b2.
 *   a1 fox 2     b1 rabbit 1  c1 mouse 2
 *   a2 mouse 1   b2 fox 2     c2 rabbit 2
 *   a3 rabbit 2  b3 mouse 2   c3 fox 2
 */
type Arrange = (s: GameState) => void;

/** The turn of the Marquise in seat 0, from the start of a phase. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['birds']) =>
  new Scene(['marquise', ...others], (s) => {
    arrange(s);
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
  });
const daylight = (arrange: Arrange, others?: FactionId[]) => from('daylight', arrange, others);
/** The Marquise in seat 1, while somebody else takes a turn. */
const visiting = (arrange: Arrange, run: ConstructorParameters<typeof Scene>[2], others: FactionId[] = []) =>
  new Scene(['birds', 'marquise', ...others], arrange, run);

const summaryOf = (s: Scene, seat: Seat = 0) => s.view(null).seats[seat]?.summary as MarquiseSummary;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const wood = (s: Scene, at: ClearingId) => tokensAt(s.g, at, 0, 'wood');
const supply = (s: Scene, name: string, seat: Seat = 0) => inSupply(s.g, seat, name);
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const actionsLeft = (s: Scene) => summaryOf(s).turn?.actionsLeft;

describe('setup', () => {
  const setup = (order: FactionId[] = ['marquise', 'birds']) =>
    new Scene(order, (s) => {
      s.stack = [
        { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
        { id: 1, kind: 'setup', step: 'next', data: 0 },
      ];
      s.nextFrameId = 2;
    });

  test('law 6.3.1: 25 warriors, 8 wood, and 6 of each building', () => {
    expect(factions.find((f) => f.id === 'marquise')?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 25 },
      wood: { kind: 'token', count: 8 },
      keep: { kind: 'token', count: 1 },
      sawmill: { kind: 'building', count: 6 },
      workshop: { kind: 'building', count: 6 },
      recruiter: { kind: 'building', count: 6 },
    });
  });
  test('law 6.3.2: the keep goes in any corner, which is the starting clearing', () => {
    const s = setup();
    expect(s.asked).toEqual(['0 marquise.keep']);
    expect(s.options()).toEqual(['keep:a1', 'keep:c3', 'keep:c1', 'keep:a3']);
    s.answer('keep:c1');
    expect(placesOf(s.g, 0, 'keep')).toEqual(['c1']);
    expect(s.state.seats[0]?.home).toBe('c1');
  });
  test('law 6.3.3: a warrior everywhere except in the opposite corner', () => {
    const s = setup().answer('keep:c1');
    const counts = Object.entries(s.state.board).map(([at, c]) => [at, c.warriors[0] ?? 0]);
    expect(counts.filter(([, n]) => n !== 1)).toEqual([['a3', 0]]);
    expect(supply(s, 'warrior')).toBe(17);
  });
  test('law 6.3.4: one of each building at the keep or next to it, in any combination', () => {
    const s = setup().answer('keep:a1');
    const places = ['a1', 'b1', 'a2', 'b2'];
    expect(s.options().toSorted()).toEqual(
      ['sawmill', 'workshop', 'recruiter'].flatMap((b) => places.map((at) => `${b}:${at}`)).toSorted(),
    );
    s.answer('recruiter:a1');
    expect(s.options().some((o) => o.startsWith('recruiter'))).toBe(false);
    s.answer('sawmill:a1');
    // Law 2.2.3: both slots are taken.
    expect(s.options()).toEqual(['workshop:b1', 'workshop:a2', 'workshop:b2']);
    s.answer('workshop:b2');
    expect(s.asked).not.toContain('0 marquise.buildings');
    expect([buildingsAt(s.g, 'a1', 0), buildingsAt(s.g, 'b2', 0, 'workshop')]).toEqual([2, 1]);
  });
  test('law 6.3.5: five of each building are left, and nothing was scored or paid', () => {
    const s = setup();
    for (const o of ['keep:a1', 'sawmill:a1', 'workshop:a1', 'recruiter:b2']) s.answer(o);
    expect(['sawmill', 'workshop', 'recruiter'].map((n) => supply(s, n))).toEqual([5, 5, 5]);
    expect(s.state.seats[0]?.score).toBe(0);
    expect(summaryOf(s).tracks).toEqual({
      sawmill: { built: 1, cost: 1, points: 1 },
      workshop: { built: 1, cost: 1, points: 2 },
      recruiter: { built: 1, cost: 1, points: 1 },
    });
  });
  test('law 5.1.7 and 7.3.2: they set up first, so others can start opposite', () => {
    const s = setup(['birds', 'marquise']).answer('keep:c1');
    for (const o of ['sawmill:c1', 'workshop:c1', 'recruiter:b2']) s.answer(o);
    expect(s.state.seats.map((p) => p.home)).toEqual(['a3', 'c1']);
  });
});

describe('the keep', () => {
  test('law 6.2.2: others cannot place there, but the Marquise can if there is room', () => {
    const s = visiting(
      (x) => put(x, 1, 'keep', 'a1'),
      (c) => {
        expect(placePieces(c, 0, 'warrior', 'a1')).toBe(0);
        expect(placePieces(c, 0, 'roost', 'a1')).toBe(0);
        expect(placePieces(c, 1, 'warrior', 'a1')).toBe(1);
        expect(placePieces(c, 1, 'sawmill', 'a1', 3)).toBe(2);
      },
    );
    expect(canPlace(s.g, 0, 'warrior', 'b1')).toBe(true);
    expect(canPlace(s.g, 1, 'wood', 'a1')).toBe(true);
    expect(canPlace(s.g, 1, 'workshop', 'a1')).toBe(false);
  });
  test('law 6.2.2: others can move in', () => {
    const s = visiting(
      (x) => {
        put(x, 1, 'keep', 'a1');
        put(x, 0, 'warrior', 'b1', 2);
      },
      (c) => {
        const o = moveOptions(c, 0).find((m) => m.id === 'move:b1:a1');
        if (!o) throw new Error('they may not move in');
        takeMove(c, 0, o, 2);
      },
    );
    expect(warriors(s, 'a1')).toBe(2);
  });
  test('law 6.2.2: once removed it protects nothing, and never comes back', () => {
    const s = visiting(
      (x) => {
        put(x, 1, 'keep', 'a1');
        put(x, 1, 'warrior', 'a2');
      },
      (c) => {
        removeAllEnemies(c, 0, ['a1']);
        expect(placePieces(c, 0, 'warrior', 'a1')).toBe(1);
      },
    );
    expect(supply(s, 'keep', 1)).toBe(1);
    const later = daylight((x) => put(x, 0, 'warrior', 'a1', 3));
    expect(later.options().filter((o) => o.includes('keep'))).toEqual([]);
  });
});

describe('field hospitals', () => {
  /** The Marquise in seat 1 has a keep in a1. */
  const hurt = (arrange: Arrange, clearings: ClearingId[], others?: FactionId[]) =>
    visiting(
      (x) => {
        put(x, 1, 'keep', 'a1');
        arrange(x);
      },
      (c) => removeAllEnemies(c, 0, clearings),
      others,
    );

  test('law 6.2.3: a matching card brings all of those warriors to the keep', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b1', 3);
        deal(x, 1, 'make-tea-2', 'make-tea-1', 'make-tea-3', 'armorers-1');
      },
      ['b1'],
    );
    expect(s.asked).toEqual(['1 marquise.hospitals']);
    // b1 is a rabbit clearing. The keep is in a fox one, which doesn't matter.
    expect(s.options()).toEqual(['heal:make-tea-2', 'heal:armorers-1', 'decline']);
    expect(s.decision().prompt).toBe(
      'Return 3 warriors from Rabbit b1 to your keep for a rabbit or bird card?',
    );
    s.answer('heal:make-tea-2');
    expect(s.state.discard).toEqual(['make-tea-2']);
    expect([warriors(s, 'a1', 1), supply(s, 'warrior', 1)]).toEqual([3, 22]);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 6.2.3: they may decline, and then the warriors stay in the supply', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b1', 3);
        deal(x, 1, 'make-tea-2');
      },
      ['b1'],
    ).answer('decline');
    expect([warriors(s, 'a1', 1), s.state.hands[1]]).toEqual([0, ['make-tea-2']]);
  });
  test('law 6.2.3: whether they are asked says nothing about their cards', () => {
    const holding = (...hand: string[]) =>
      hurt(
        (x) => {
          put(x, 1, 'warrior', 'b1');
          deal(x, 1, ...hand);
        },
        ['b1'],
      );
    const [without, having] = [holding('make-tea-1'), holding('make-tea-2')];
    expect(without.asked).toEqual(['1 marquise.hospitals']);
    expect(without.options()).toEqual(['decline']);
    expect(without.decision().unavailable).toEqual([
      {
        action: 'heal',
        reason:
          'You have no rabbit or bird card for Field Hospitals. You are asked anyway, so that nobody can tell.',
        lawRef: '6.2.3',
      },
    ]);
    for (const viewer of [null, 0]) expect(without.sentTo(viewer)).toBe(having.sentTo(viewer));
    // An empty hand is public.
    expect(holding().asked).toEqual(['0 idle']);
  });
  test('law 6.2.3: nobody is asked without the keep, or if no warriors were removed', () => {
    const noKeep = visiting(
      (x) => {
        put(x, 1, 'warrior', 'b1');
        deal(x, 1, 'make-tea-2');
      },
      (c) => removeAllEnemies(c, 0, ['b1']),
    );
    expect(noKeep.asked).toEqual(['0 idle']);
    const noWarriors = hurt(
      (x) => {
        put(x, 1, 'sawmill', 'b1');
        put(x, 1, 'wood', 'b1', 2);
        put(x, 0, 'warrior', 'b1');
        deal(x, 1, 'make-tea-2');
      },
      ['b1'],
    );
    expect(noWarriors.asked).toEqual(['0 idle']);
    expect(noWarriors.state.seats[0]?.score).toBe(3);
  });
  test('law 1.5.4: a keep removed at the same moment heals nobody', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 1, 'warrior', 'c3', 2);
        deal(x, 1, 'make-tea-3', 'armorers-1');
      },
      ['a1', 'c3'],
    );
    expect(s.asked).toEqual(['0 idle']);
    expect(supply(s, 'warrior', 1)).toBe(25);
  });
  test('law 6.2.3: several clearings at once take a card each, the largest loss first', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b2');
        put(x, 1, 'warrior', 'c3', 3);
        put(x, 1, 'warrior', 'b1', 2);
        deal(x, 1, 'make-tea-3', 'make-tea-2', 'make-hammer-1');
      },
      ['b2', 'c3', 'b1'],
    );
    // The player whose turn it is has no say in it.
    expect(s.asked).toEqual(['1 marquise.hospitals']);
    expect(s.decision().prompt).toMatch(
      /^Return 3 warriors from Fox 3 to your keep for a fox or bird card.*: 2 from Rabbit b1, 1 from Fox b2\.$/,
    );
    s.answer('heal:make-tea-3');
    expect(warriors(s, 'a1', 1)).toBe(3);
    expect(s.options()).toEqual(['heal:make-tea-2', 'decline']);
    s.answer('decline');
    expect(s.options()).toEqual(['heal:make-hammer-1', 'decline']);
    s.answer('heal:make-hammer-1');
    expect([warriors(s, 'a1', 1), supply(s, 'warrior', 1)]).toEqual([4, 21]);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 6.2.3: spending the last card ends it', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b2');
        put(x, 1, 'warrior', 'c3');
        deal(x, 1, 'make-tea-3');
      },
      ['b2', 'c3'],
    ).answer('heal:make-tea-3');
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 6.2.3: groups removed from one clearing by different players are healed together', () => {
    const s = visiting(
      (x) => {
        put(x, 1, 'keep', 'a1');
        put(x, 1, 'warrior', 'b1', 3);
        deal(x, 1, 'make-tea-2');
      },
      (c) => {
        const group = { seat: 1, kind: 'warrior' as const, name: 'warrior', at: 'b1' };
        removePieces(c, 'effect', [
          { ...group, count: 1, by: 0 },
          { ...group, count: 2, by: 2 },
        ]);
      },
      ['mice'],
    ).answer('heal:make-tea-2');
    expect(warriors(s, 'a1', 1)).toBe(3);
  });
  test("law 1.1.3: other effects of the same removal are ordered by the turn's player", () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b1');
        put(x, 1, 'warrior', 'b2');
        put(x, 2, 'sympathy', 'b1');
        deal(x, 1, 'make-tea-2');
        deal(x, 0, 'make-boot-1');
      },
      ['b1', 'b2'],
      ['mice'],
    );
    expect(s.asked).toEqual(['0 triggers.order']);
    expect(s.decision().options.map((o) => o.label)).toEqual([
      'Field Hospitals (warriors may go back to the keep)',
      'Outrage in b1',
    ]);
  });
  test('law 6.2.3: hospitals that are impossible are not put in order with other effects', () => {
    const s = hurt(
      (x) => {
        put(x, 1, 'warrior', 'b1');
        put(x, 2, 'sympathy', 'b1');
        deal(x, 0, 'make-boot-1');
      },
      ['b1'],
      ['mice'],
    );
    expect(s.asked).toEqual(['0 mice.outrage']);
  });
  test('law 6.2.3: an own warrior removed as a cost can be healed too', () => {
    const s = daylight((x) => {
      put(x, 0, 'keep', 'a1');
      put(x, 0, 'warrior', 'b2', 2);
      craftFor(x, 0, 'tax-1');
      deal(x, 0, 'make-tea-3');
    }).answer('use:tax-1:b2');
    expect(s.asked).toEqual(['0 marquise.hospitals']);
    s.answer('heal:make-tea-3');
    expect([warriors(s, 'a1'), warriors(s, 'b2')]).toEqual([1, 1]);
    expect(s.asked).toEqual(['0 turn.action']);
    expect(actionsLeft(s)).toBe(3);
  });
  test('law 1.4.2: the card drawn for that warrior can heal it, even from an empty hand', () => {
    const arrange = (x: GameState) => {
      put(x, 0, 'keep', 'a1');
      put(x, 0, 'warrior', 'b2', 2);
      craftFor(x, 0, 'tax-1');
      deal(x, 0, 'make-tea-3');
      x.hands[0] = [];
      x.deck.push('make-tea-3');
    };
    const s = daylight(arrange).answer('use:tax-1:b2');
    expect(s.asked).toEqual(['0 marquise.hospitals']);
    s.answer('heal:make-tea-3');
    expect([warriors(s, 'a1'), warriors(s, 'b2')]).toEqual([1, 1]);
  });
  test('law 6.2.3: warriors lost in battle, as defender in the turn of another', () => {
    const s = visiting(
      (x) => {
        put(x, 1, 'keep', 'a1');
        put(x, 1, 'warrior', 'b1', 2);
        put(x, 0, 'warrior', 'b1', 3);
        deal(x, 1, 'armorers-1');
        loadDice(x, 2, 0);
      },
      (c) => startBattle(c, 0, 1, 'b1'),
    ).answer('decline');
    expect(s.asked).toEqual(['1 marquise.hospitals']);
    s.answer('heal:armorers-1');
    expect([warriors(s, 'a1', 1), warriors(s, 'b1', 1)]).toEqual([2, 0]);
  });
  test('law 4.3.1.2 (FAQ): warriors ambushed at the keep can return in time to fight on', () => {
    const ambushed = () => {
      const s = new Scene(
        ['marquise', 'birds'],
        (x) => {
          put(x, 0, 'keep', 'a1');
          put(x, 0, 'warrior', 'a1', 2);
          put(x, 1, 'warrior', 'a1', 3);
          deal(x, 0, 'make-tea-3');
          deal(x, 1, 'ambush-fox-0');
        },
        (c) => startBattle(c, 0, 1, 'a1'),
      );
      return s.answer('ambush:ambush-fox-0').answer('decline');
    };
    const healed = ambushed();
    expect(healed.asked).toEqual(['0 marquise.hospitals']);
    expect(healed.find('diceRolled')).toEqual([]);
    healed.answer('heal:make-tea-3');
    expect(healed.find('diceRolled')).toHaveLength(1);

    const lost = ambushed().answer('decline');
    expect(lost.find('diceRolled')).toEqual([]);
    expect(lost.find('battleEnded')).toHaveLength(1);
  });
});

describe('birdsong', () => {
  test('law 6.4: one wood for every sawmill', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'sawmill', 'a1', 2);
      put(x, 0, 'sawmill', 'b1');
      put(x, 0, 'wood', 'b1');
    });
    expect([wood(s, 'a1'), wood(s, 'b1'), supply(s, 'wood')]).toEqual([2, 2, 4]);
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('law 6.4 and 1.5.4: with too little wood, all of it is placed where they choose', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'sawmill', 'a1', 2);
      put(x, 0, 'sawmill', 'b1');
      put(x, 0, 'wood', 'c3', 6);
    });
    expect(s.asked).toEqual(['0 marquise.wood']);
    expect(s.decision().options).toHaveLength(1);
    expect(s.decision().options[0]?.param).toEqual({ type: 'allocate', total: 2, max: { a1: 2, b1: 1 } });
    expect(() => s.answer('place', { b1: 2 })).toThrow('illegal-param');
    expect(() => s.answer('place', { a1: 1 })).toThrow('illegal-param');
    s.answer('place', { a1: 1, b1: 1 });
    expect([wood(s, 'a1'), wood(s, 'b1'), supply(s, 'wood')]).toEqual([1, 1, 0]);
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('law 6.4: nothing is asked if there is no choice', () => {
    const one = from('birdsong', (x) => {
      put(x, 0, 'sawmill', 'a1', 2);
      put(x, 0, 'wood', 'c3', 7);
    });
    expect([wood(one, 'a1'), one.asked]).toEqual([1, ['0 turn.action']]);
    const none = from('birdsong', (x) => {
      put(x, 0, 'sawmill', 'a1');
      put(x, 0, 'sawmill', 'b1');
      put(x, 0, 'wood', 'c3', 8);
    });
    expect(none.asked).toEqual(['0 turn.action']);
  });
});

describe('daylight', () => {
  test('law 6.2.1 and 6.5: workshops craft, each once per turn', () => {
    const s = daylight((x) => {
      put(x, 0, 'workshop', 'a1');
      deal(x, 0, 'make-sword-1', 'make-tea-3', 'make-bag-1');
    });
    expect(starting(s, 'craft:')).toHaveLength(2);
    s.answer('craft:make-sword-1:workshop:a1:0');
    expect(s.state.seats[0]).toMatchObject({ score: 2, items: [{ item: 'sword' }] });
    expect(starting(s, 'craft:')).toEqual([]);
    expect(actionsLeft(s)).toBe(3);
  });
  test('law 6.5: crafting comes before the first action', () => {
    const ready: Arrange = (x) => {
      put(x, 0, 'workshop', 'a1');
      put(x, 0, 'warrior', 'a1', 2);
      deal(x, 0, 'make-sword-1', 'armorers-1');
    };
    for (const first of ['move:a1:b1', 'extraAction:armorers-1']) {
      const s = daylight(ready);
      s.answer(first, first.startsWith('move') ? 1 : undefined);
      if (s.asked[0] === '0 marquise.march') s.answer('stop');
      expect(starting(s, 'craft:')).toEqual([]);
      expect(reason(s, 'craft')).toMatch(/before your first action/);
    }
  });
  test('law 3.3.4 and 1.4.1: dominance cards and effects for any time are not actions, and do not end crafting', () => {
    const s = daylight(
      (x) => {
        put(x, 0, 'workshop', 'a1');
        craftFor(x, 0, 'spies-1');
        deal(x, 0, 'make-sword-1', 'make-tea-3');
        x.available.push('dominance-fox');
        x.deck = x.deck.filter((card) => card !== 'dominance-fox');
      },
      ['birds', 'mice'],
    );
    s.answer('use:spies-1:1').answer('dominance:take:dominance-fox:make-tea-3');
    expect(s.state.hands[0]).toEqual(['make-sword-1', 'dominance-fox']);
    expect(starting(s, 'craft:')).toHaveLength(1);
    expect(actionsLeft(s)).toBe(3);
  });
  test('law 3.3.4: they stay available when all actions are used', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1', 9);
      put(x, 1, 'warrior', 'a1');
      craftFor(x, 0, 'spies-1');
      deal(x, 0, 'make-tea-3');
      x.available.push('dominance-fox');
      x.deck = x.deck.filter((card) => card !== 'dominance-fox');
    });
    for (let i = 0; i < 3; i++) s.answer('move:a1:b1', 1).answer('stop');
    expect(s.options()).toEqual(['use:spies-1:1', 'dominance:take:dominance-fox:make-tea-3', 'end']);
  });
  test('law 6.5: three actions, in any order and number', () => {
    const s = daylight((x) => {
      put(x, 0, 'sawmill', 'a1');
      put(x, 0, 'warrior', 'a1', 3);
      deal(x, 0, 'make-tea-3', 'make-sword-1', 'make-hammer-1');
    });
    expect(summaryOf(s).turn).toEqual({ actionsLeft: 3, recruited: false });
    s.answer('overwork:a1:make-tea-3').answer('overwork:a1:make-sword-1');
    expect(actionsLeft(s)).toBe(1);
    s.answer('overwork:a1:make-hammer-1');
    expect(actionsLeft(s)).toBe(0);
    expect(s.options()).toEqual(['end']);
    for (const action of ['battle', 'move', 'recruit', 'build', 'overwork']) {
      expect(reason(s, action)).toMatch(/used all your actions/);
    }
    expect(s.answer('end').state.turn.phase).not.toBe('daylight');
  });
  test('law 6.5: they may stop early', () => {
    const s = daylight((x) => put(x, 0, 'warrior', 'a1', 3)).answer('end');
    expect(s.state.turn.seat).toBe(1);
    expect(summaryOf(s).turn).toBeNull();
  });
  test('law 6.5: any number of bird cards buy an action each, also after the third', () => {
    const s = daylight(
      (x) => {
        put(x, 0, 'warrior', 'a1', 9);
        deal(x, 0, 'armorers-1', 'ambush-bird-3', 'dominance-bird', 'make-tea-1');
      },
      ['birds', 'mice'],
    );
    // Law 2.1.1.2: no other card stands in for a bird.
    expect(starting(s, 'extraAction:')).toHaveLength(3);
    s.answer('extraAction:armorers-1');
    expect(actionsLeft(s)).toBe(4);
    for (let i = 0; i < 4; i++) s.answer('move:a1:b1', 1).answer('stop');
    expect(s.options()).toEqual(['extraAction:ambush-bird-3', 'extraAction:dominance-bird', 'end']);
    s.answer('extraAction:ambush-bird-3').answer('extraAction:dominance-bird');
    expect(actionsLeft(s)).toBe(2);
    expect(reason(s, 'extraAction')).toBe('You have no bird cards.');
    // Law 3.3.3.
    expect([s.state.discard, s.state.available]).toEqual([
      ['armorers-1', 'ambush-bird-3'],
      ['dominance-bird'],
    ]);
    s.answer('move:a1:b1', 1);
    expect(s.asked).toEqual(['0 marquise.march']);
  });
  test('without any pieces, nothing is possible, but the game goes on', () => {
    const s = daylight((x) => deal(x, 0, 'make-tea-3'));
    expect(s.options()).toEqual(['end']);
    expect(s.decision().unavailable.map((u) => [u.action, u.lawRef])).toEqual([
      ['battle', '4.3'],
      ['move', '4.2.1'],
      ['recruit', '6.5.3'],
      ['build', '6.5.4.1'],
      ['overwork', '6.5.5'],
      ['extraAction', '6.5'],
      ['craft', '4.1'],
    ]);
    expect(s.answer('end').state.winners).toEqual([]);
    expect(s.state.turn.seat).toBe(1);
  });
});

describe('battle and march', () => {
  test('law 6.5.1: a battle is one action', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1', 3);
      put(x, 1, 'warrior', 'a1');
      put(x, 1, 'warrior', 'b1');
      loadDice(x, 1, 0);
    });
    expect(starting(s, 'battle:')).toEqual(['battle:a1:1']);
    s.answer('battle:a1:1');
    expect([warriors(s, 'a1', 1), actionsLeft(s)]).toEqual([0, 2]);
    expect(reason(s, 'battle')).toMatch(/share a clearing/);
  });
  test('law 6.5.2 and 4.2.2: up to two moves, of the same warriors or others', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1', 3);
      put(x, 0, 'warrior', 'c3', 2);
    }).answer('move:a1:b1', 2);
    expect(s.asked).toEqual(['0 marquise.march']);
    expect(s.options()).toEqual(expect.arrayContaining(['move:b1:c1', 'move:a1:a2', 'move:c3:c2', 'stop']));
    s.answer('move:b1:c1', 2);
    expect([warriors(s, 'a1'), warriors(s, 'c1')]).toEqual([1, 2]);
    expect(s.asked).toEqual(['0 turn.action']);
    expect(actionsLeft(s)).toBe(2);
  });
  test('law 6.5.2: stopping after one move also uses the action', () => {
    const s = daylight((x) => put(x, 0, 'warrior', 'a1', 3))
      .answer('move:a1:b1', 1)
      .answer('stop');
    expect([s.asked, actionsLeft(s)]).toEqual([['0 turn.action'], 2]);
  });
  test('law 1.4.2: nothing can interrupt a March', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1', 3);
      craftFor(x, 0, 'spies-1', 'tax-1');
      deal(x, 0, 'armorers-1', 'make-tea-3');
      x.available.push('dominance-fox');
      x.deck = x.deck.filter((card) => card !== 'dominance-fox');
    }).answer('move:a1:b1', 1);
    expect(new Set(s.decision().options.map((o) => o.action))).toEqual(new Set(['move', 'stop']));
  });
  test('law 4.2.1: the second move is judged by the board after the first', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1');
      put(x, 0, 'warrior', 'c1');
      put(x, 1, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'b1');
      put(x, 1, 'warrior', 'c2');
      put(x, 1, 'warrior', 'b2');
    });
    expect(starting(s, 'move:')).toEqual(['move:a1:b1', 'move:a1:a2', 'move:a1:b2']);
    s.answer('move:a1:a2', 1);
    expect(starting(s, 'move:')).toEqual(['move:a2:a1', 'move:a2:b2', 'move:a2:a3']);
  });
  test('law 6.5.2: a March ends by itself if there is nowhere left to go', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1');
      put(x, 1, 'warrior', 'b2', 3);
      for (const at of ['a1', 'b1', 'c1', 'a2', 'c2', 'a3', 'b3', 'c3']) put(x, 1, 'warrior', at, 1);
      put(x, 0, 'recruiter', 'a1');
    });
    s.answer('move:a1:b2', 1);
    expect(s.asked).toEqual(['0 turn.action']);
    expect(reason(s, 'move')).toMatch(/must rule/);
  });
  test('law 6.5.2 and 8.2.6: what the first move sets off comes before the second', () => {
    const s = daylight(
      (x) => {
        put(x, 0, 'warrior', 'a1', 3);
        put(x, 1, 'sympathy', 'b1');
        deal(x, 0, 'make-tea-2', 'make-boot-1');
      },
      ['mice'],
    ).answer('move:a1:b1', 2);
    expect(s.asked).toEqual(['0 mice.outrage']);
    s.answer('give:make-tea-2');
    expect(s.asked).toEqual(['0 marquise.march']);
  });
});

describe('recruit', () => {
  test('law 6.5.3: one warrior for every recruiter, once per turn', () => {
    const s = daylight((x) => {
      put(x, 0, 'recruiter', 'a1', 2);
      put(x, 0, 'recruiter', 'b1');
    });
    expect(s.decision().options.find((o) => o.id === 'recruit')?.param).toBeUndefined();
    s.answer('recruit');
    expect([warriors(s, 'a1'), warriors(s, 'b1'), actionsLeft(s)]).toEqual([2, 1, 2]);
    expect(summaryOf(s).turn?.recruited).toBe(true);
    expect(reason(s, 'recruit')).toBe('You can only recruit once per turn.');
    s.answer('move:a1:b1', 1).answer('stop');
    expect(s.options()).not.toContain('recruit');
  });
  test('law 6.5.3: again in the next turn', () => {
    const s = daylight((x) => put(x, 0, 'recruiter', 'a1'), ['cats'])
      .answer('recruit')
      .answer('end')
      .answer('end');
    expect([s.state.turn.seat, summaryOf(s).turn]).toEqual([0, { actionsLeft: 3, recruited: false }]);
    expect(s.options()).toContain('recruit');
  });
  test('law 1.5.4: with too few warriors, they choose the recruiters', () => {
    const s = daylight((x) => {
      put(x, 0, 'recruiter', 'a1', 2);
      put(x, 0, 'recruiter', 'b1');
      put(x, 0, 'warrior', 'c3', 23);
    });
    const recruit = s.decision().options.find((o) => o.id === 'recruit');
    expect(recruit?.param).toEqual({ type: 'allocate', total: 2, max: { a1: 2, b1: 1 } });
    s.answer('recruit', { a1: 1, b1: 1 });
    expect([warriors(s, 'a1'), warriors(s, 'b1'), supply(s, 'warrior')]).toEqual([1, 1, 0]);
  });
  test('law 6.5.3: impossible without recruiters or warriors', () => {
    const none = daylight((x) => put(x, 0, 'warrior', 'a1'));
    expect(reason(none, 'recruit')).toBe('You have no recruiters on the map.');
    const all = daylight((x) => {
      put(x, 0, 'recruiter', 'a1');
      put(x, 0, 'warrior', 'a1', 25);
    });
    expect(reason(all, 'recruit')).toBe('All your warriors are on the map.');
  });
});

describe('build', () => {
  const param = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id)?.param;

  test('law 6.5.4.1: in a clearing they rule with an open slot', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1');
      put(x, 0, 'warrior', 'b1');
      put(x, 1, 'warrior', 'b1');
      put(x, 0, 'warrior', 'b2');
      put(x, 0, 'workshop', 'a2'); // a ruin takes the other slot
      put(x, 0, 'recruiter', 'c3');
      put(x, 0, 'wood', 'a1');
    });
    expect(starting(s, 'build:sawmill')).toEqual([
      'build:sawmill:a1',
      'build:sawmill:b2',
      'build:sawmill:c3',
    ]);
  });
  test('law 6.5.4.1 and 21.20: three kinds, each with the cost and points of its own next space', () => {
    const s = daylight((x) => {
      put(x, 0, 'warrior', 'a1');
      put(x, 0, 'workshop', 'c1', 2);
      put(x, 0, 'recruiter', 'c3', 1);
      put(x, 0, 'wood', 'a1');
    });
    // Law 6.5.4.2: the first of a kind is free, wherever the wood is.
    expect(starting(s, 'build:')).toEqual(['build:sawmill:a1', 'build:sawmill:c3', 'build:recruiter:a1']);
    s.answer('build:sawmill:c3');
    expect([wood(s, 'a1'), s.state.seats[0]?.score]).toEqual([1, 0]);
    s.answer('build:recruiter:a1');
    expect([wood(s, 'a1'), s.state.seats[0]?.score, actionsLeft(s)]).toEqual([0, 1, 1]);
  });
  test('law 6.5.4.2: wood comes from the clearing and any connected through clearings they rule', () => {
    const s = daylight((x) => {
      // A chain b1 - c1 - c2 - c3, and a3 cut off from it by b2 and b3, which they don't rule.
      for (const at of ['b1', 'c1', 'c2', 'c3', 'a3']) put(x, 0, 'warrior', at);
      put(x, 1, 'warrior', 'b2');
      put(x, 0, 'warrior', 'b2');
      put(x, 0, 'sawmill', 'c1', 2);
      put(x, 0, 'wood', 'c3');
      put(x, 0, 'wood', 'b1');
      put(x, 0, 'wood', 'a3');
      put(x, 0, 'wood', 'b2', 3);
    });
    expect(starting(s, 'build:sawmill')).toEqual([
      'build:sawmill:b1',
      'build:sawmill:c2',
      'build:sawmill:c3',
    ]);
    expect(param(s, 'build:sawmill:b1')).toBeUndefined();
    s.answer('build:sawmill:b1');
    expect(['b1', 'c3', 'a3', 'b2'].map((at) => wood(s, at))).toEqual([0, 0, 1, 3]);
    expect(s.state.seats[0]?.score).toBe(2);
  });
  test('law 6.5.4.2: they choose which wood to use if they have more than they need', () => {
    const s = daylight((x) => {
      for (const at of ['a1', 'b1', 'b2']) put(x, 0, 'warrior', at);
      put(x, 0, 'workshop', 'c1', 2);
      put(x, 0, 'warrior', 'c3');
      put(x, 0, 'wood', 'a1', 2);
      put(x, 0, 'wood', 'b1');
    });
    expect(param(s, 'build:workshop:b2')).toEqual({ type: 'allocate', total: 2, max: { a1: 2, b1: 1 } });
    s.answer('build:workshop:b2', { a1: 1, b1: 1 });
    expect([wood(s, 'a1'), wood(s, 'b1'), supply(s, 'wood')]).toEqual([1, 0, 7]);
    expect([buildingsAt(s.g, 'b2', 0, 'workshop'), s.state.seats[0]?.score]).toEqual([1, 2]);
  });
  test('the option says which wood it takes, if there is no choice, and what it scores', () => {
    const s = daylight((x) => {
      for (const at of ['a1', 'b1', 'b2']) put(x, 0, 'warrior', at);
      put(x, 0, 'workshop', 'c1', 2);
      put(x, 0, 'wood', 'a1');
      put(x, 0, 'wood', 'b1');
    });
    const option = (id: string) => s.decision().options.find((o) => o.id === id);
    const subject = { type: 'piece', seat: 0, kind: 'token', name: 'wood' };
    expect(option('build:workshop:b2')).toMatchObject({
      points: 2,
      costs: [
        { subject, from: { at: 'clearing', clearing: 'a1' }, count: 1 },
        { subject, from: { at: 'clearing', clearing: 'b1' }, count: 1 },
      ],
    });
    // The first sawmill is free.
    expect(option('build:sawmill:b2')?.costs).toBeUndefined();
  });
  test('law 3.2.1: spending wood scores nothing by itself', () => {
    const s = daylight((x) => {
      put(x, 0, 'sawmill', 'a1');
      put(x, 0, 'wood', 'a1');
    }).answer('build:sawmill:a1');
    expect(s.find('scored')).toMatchObject([{ seat: 0, points: 1, reason: 'building a sawmill' }]);
    expect(s.order('piecesRemoved', 'piecesPlaced', 'scored')).toEqual([
      'piecesRemoved',
      'piecesPlaced',
      'scored',
    ]);
  });
  test('law 6.5.4: why it is impossible', () => {
    const why = (arrange: Arrange) => reason(daylight(arrange), 'build');
    expect(why((x) => put(x, 1, 'warrior', 'a1'))).toBe("You don't rule any clearing.");
    expect(why((x) => put(x, 0, 'sawmill', 'a1', 2))).toBe(
      'No clearing you rule has room for another building.',
    );
    const started: Arrange = (x) => {
      for (const name of ['sawmill', 'workshop', 'recruiter']) put(x, 0, name, 'c3');
      put(x, 0, 'warrior', 'a1');
    };
    expect(why(started)).toMatch(/more wood/);
  });
  test('law 21.24: removed buildings return to the rightmost space, so the next one is cheaper again', () => {
    const s = new Scene(
      ['marquise', 'birds'],
      (x) => {
        put(x, 0, 'recruiter', 'a1', 2);
        put(x, 0, 'recruiter', 'c1', 2);
        put(x, 0, 'recruiter', 'c3', 1);
      },
      (c) => {
        const track = () => c.rules.factions.marquise?.summary(c, 0) as MarquiseSummary;
        expect(track().tracks.recruiter).toEqual({ built: 5, cost: 4, points: 4 });
        expect(track().draw).toBe(3);
        payPieces(c, [{ seat: 0, kind: 'building', name: 'recruiter', count: 1, at: 'c3' }]);
        expect(track().tracks.recruiter).toEqual({ built: 4, cost: 3, points: 3 });
        expect(track().draw).toBe(2);
        payPieces(c, [{ seat: 0, kind: 'building', name: 'recruiter', count: 2, at: 'c1' }]);
      },
    );
    expect(summaryOf(s).tracks.recruiter).toEqual({ built: 2, cost: 2, points: 2 });
    expect(summaryOf(s).draw).toBe(1);
  });
  test('law 6.5.4: a full track has no next building', () => {
    const s = daylight((x) => {
      for (const at of ['a1', 'c1', 'c2']) put(x, 0, 'sawmill', at, 2);
      put(x, 0, 'warrior', 'c3');
      put(x, 0, 'wood', 'c3', 8);
    });
    expect(starting(s, 'build:sawmill')).toEqual([]);
    expect(summaryOf(s).tracks.sawmill).toEqual({ built: 6, cost: null, points: null });
  });
  test('law 3.1: a building can win the game', () => {
    const s = daylight((x) => {
      put(x, 0, 'sawmill', 'a1');
      put(x, 0, 'wood', 'a1');
      const st = x.seats[0];
      if (st) st.score = 29;
    }).answer('build:sawmill:a1');
    expect(s.state).toMatchObject({ winners: [0], pending: [] });
    expect(summaryOf(s).turn).toBeNull();
  });
});

describe('overwork', () => {
  test('law 6.5.5: a card matching the clearing of a sawmill, or a bird, for one wood there', () => {
    const s = daylight((x) => {
      put(x, 0, 'sawmill', 'a1', 2);
      put(x, 0, 'sawmill', 'c1');
      deal(x, 0, 'make-tea-3', 'make-tea-2', 'armorers-1', 'make-tea-1');
    });
    expect(starting(s, 'overwork:')).toEqual([
      'overwork:a1:make-tea-3',
      'overwork:a1:armorers-1',
      'overwork:c1:armorers-1',
      'overwork:c1:make-tea-1',
    ]);
    s.answer('overwork:c1:armorers-1');
    expect([wood(s, 'a1'), wood(s, 'c1'), actionsLeft(s)]).toEqual([0, 1, 2]);
    expect(s.state.discard).toEqual(['armorers-1']);
  });
  test('law 6.5.5: why it is impossible', () => {
    const why =
      (...hand: string[]) =>
      (woodOut: number, sawmills: number) =>
        reason(
          daylight((x) => {
            if (sawmills) put(x, 0, 'sawmill', 'a1', sawmills);
            if (woodOut) put(x, 0, 'wood', 'a1', woodOut);
            deal(x, 0, ...hand);
          }),
          'overwork',
        );
    expect(why('make-tea-3')(0, 0)).toBe('You have no sawmills on the map.');
    expect(why('make-tea-3')(8, 1)).toBe('All your wood is on the map.');
    expect(why('make-tea-1')(0, 1)).toMatch(/no card that matches/);
  });
});

describe('evening', () => {
  test('law 6.6: one card, and one more with three and with five recruiters', () => {
    const drawn = (recruiters: ClearingId[]) => {
      const s = from('evening', (x) => {
        for (const at of recruiters) put(x, 0, 'recruiter', at);
      });
      return [summaryOf(s).draw, s.state.hands[0]?.length];
    };
    const places = ['a1', 'a1', 'c1', 'c1', 'c3', 'c3'];
    const counts = [0, 1, 2, 3, 4, 5, 6].map((n) => drawn(places.slice(0, n)));
    expect(counts).toEqual([1, 1, 1, 2, 2, 3, 3].map((n) => [n, n]));
  });
  test('law 6.6: then down to five cards of their choice', () => {
    const s = new Scene(['marquise', 'birds'], (x) => {
      x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'evening', since: 0 } }];
      deal(x, 0, 'make-tea-1', 'make-tea-2', 'make-tea-3', 'armorers-1', 'make-bag-1');
    });
    expect(s.asked).toEqual(['0 hand.discard']);
    expect(s.decision()).toMatchObject({ lawRef: '6.6', options: [{ param: { size: 1 } }] });
    s.answer('discard', ['make-tea-2']);
    expect(s.state.hands[0]).toHaveLength(5);
  });
});

describe('what others see', () => {
  test('the summary follows the turn, and nobody is sent options or cards', () => {
    const s = daylight((x) => {
      put(x, 0, 'sawmill', 'a1');
      deal(x, 0, 'make-tea-3', 'armorers-1');
    });
    expect(summaryOf(s)).toEqual({
      tracks: {
        sawmill: { built: 1, cost: 1, points: 1 },
        workshop: { built: 0, cost: 0, points: 0 },
        recruiter: { built: 0, cost: 0, points: 0 },
      },
      keep: null,
      draw: 1,
      turn: { actionsLeft: 3, recruited: false },
    });
    expect(s.sentTo(1)).not.toMatch(/make-tea-3|armorers-1/);
    expect(s.view(1).waitingOn).toEqual([{ seat: 0, kind: 'turn.action', lawRef: '6.5' }]);
  });
  test('the summary counts three actions while effects at the start of Daylight are offered', () => {
    const s = new Scene(['marquise', 'birds'], (x) => {
      x.turn.phase = 'daylight';
    });
    expect(summaryOf(s).turn).toEqual({ actionsLeft: 3, recruited: false });
  });
});
