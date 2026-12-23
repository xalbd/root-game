import { describe, expect, test } from 'vitest';
import { favors } from '../src/effects/favor.ts';
import { factions } from '../src/factions/index.ts';
import type {
  AllianceSummary,
  CardId,
  ClearingId,
  FactionId,
  GameState,
  Option,
  Phase,
  Seat,
} from '../src/index.ts';
import {
  inClearing,
  inSupply,
  movePieces,
  payPieces,
  placePieces,
  placesOf,
  removeAllEnemies,
  removePieces,
  startBattle,
  tokensAt,
  warriorsAt,
} from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { craftFor, deal, equip, loadDice, pull, put, Scene } from './scene.ts';

/*
 * The test map, with the open slots of each clearing. All of these are connected to b2.
 *   a1 fox 2     b1 rabbit 1  c1 mouse 2
 *   a2 mouse 1   b2 fox 2     c2 rabbit 2
 *   a3 rabbit 2  b3 mouse 2   c3 fox 2
 */
type Arrange = (s: GameState) => void;
type Run = ConstructorParameters<typeof Scene>[2];

/** The turn of the Alliance in seat 0, from the start of a phase. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['birds']) =>
  new Scene(['alliance', ...others], (s) => {
    arrange(s);
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
  });
const birdsong = (arrange: Arrange, others?: FactionId[]) => from('birdsong', arrange, others);
const daylight = (arrange: Arrange, others?: FactionId[]) => from('daylight', arrange, others);
const evening = (arrange: Arrange, others?: FactionId[]) => from('evening', arrange, others);
/** The Alliance in seat 1, while the birds in seat 0 take a turn. */
const visiting = (arrange: Arrange, run?: Run, others: FactionId[] = []) =>
  new Scene(['birds', 'alliance', ...others], arrange, run);

const support = (s: GameState, seat: Seat, ...cards: CardId[]) =>
  s.seats[seat]?.piles.supporters?.push(...pull(s, cards));
function officers(s: GameState, seat: Seat, count: number) {
  const st = s.seats[seat];
  if (!st) return;
  st.boxed += count;
  st.supply.warrior = (st.supply.warrior ?? 0) - count;
}

const summaryOf = (s: Scene, seat: Seat = 0) => s.view(null).seats[seat]?.summary as AllianceSummary;
const supporters = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.piles.supporters ?? [];
const boxed = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.boxed;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const option = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id);
const choices = (s: Scene, id: string) => {
  const p = option(s, id)?.param;
  return p?.type === 'subset' ? { size: p.size, of: p.of } : p;
};

const FOXES = ['make-boot-2', 'make-sword-1', 'make-tea-3', 'make-hammer-1', 'robbery-1', 'tax-1'];
const RABBITS = ['make-boot-1', 'make-tea-2', 'make-coins-1', 'bank-1', 'shoes-1'];
const MICE = ['make-sword-2', 'make-tea-1', 'make-bag-1', 'spies-1', 'scouts-1', 'warm-up-1'];
const BIRDS = ['sappers-1', 'sappers-2', 'armorers-1', 'brutal-1', 'claim-1'];
const [fox1, fox2, fox3] = FOXES as [string, string, string];
const [rabbit1, rabbit2] = RABBITS as [string, string];
const [mouse1, mouse2] = MICE as [string, string];
const [bird1, bird2] = BIRDS as [string, string];

/** Seat 0 moves its own warriors. */
const march =
  (seat: Seat, at: ClearingId, to: ClearingId, count = 1): NonNullable<Run> =>
  (c) =>
    movePieces(c, {
      actor: 0,
      from: inClearing(at),
      to: inClearing(to),
      pieces: [{ seat, kind: 'warrior', count }],
    });

describe('setup', () => {
  const setup = () =>
    new Scene(['birds', 'alliance', 'cats'], (s) => {
      s.stack = [
        { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
        { id: 1, kind: 'setup', step: 'next', data: 0 },
      ];
      s.nextFrameId = 2;
      s.hands[0] = pull(s, [fox1]);
    });

  test('law 8.2.5, 8.3.1 to 8.3.3: 10 warriors, 10 sympathy tokens and a base of each suit', () => {
    const module = factions.find((f) => f.id === 'alliance');
    expect(module?.pieces).toEqual({
      warrior: { kind: 'warrior', count: 10 },
      sympathy: { kind: 'token', count: 10 },
      'base-fox': { kind: 'building', count: 1 },
      'base-rabbit': { kind: 'building', count: 1 },
      'base-mouse': { kind: 'building', count: 1 },
    });
    expect(module?.setupOrder).toBe('C');
  });
  test('law 8.3.4: three supporters from the deck, and nothing on the map', () => {
    const s = setup().answer('a1');
    expect(supporters(s, 1)).toHaveLength(3);
    expect(s.state.hands[1]).toEqual([]);
    expect(['warrior', 'sympathy'].map((name) => inSupply(s.g, 1, name))).toEqual([10, 10]);
    expect(summaryOf(s, 1)).toEqual({
      sympathy: { placed: 0, cost: 1, points: 0 },
      bases: { fox: false, rabbit: false, mouse: false },
      capacity: 5,
      revolts: [],
      draw: 1,
      operationsLeft: null,
    });
  });
  test('law 8.2.3: only the Alliance sees its supporters, but everybody sees how many there are', () => {
    const s = setup().answer('a1');
    expect(s.view(1).seats[1]?.piles.supporters).toEqual({ count: 3, cards: supporters(s, 1) });
    for (const viewer of [null, 0, 2]) {
      expect(s.view(viewer).seats[1]?.piles.supporters).toEqual({ count: 3, cards: null });
      for (const card of supporters(s, 1)) expect(s.sentTo(viewer)).not.toContain(card);
    }
  });
});

describe('crafting and fighting', () => {
  test('law 8.2.1: sympathy crafts in the suit of its clearing', () => {
    const s = daylight((x) => {
      put(x, 0, 'sympathy', 'a1');
      put(x, 0, 'warrior', 'c1', 3);
      deal(x, 0, 'make-sword-1', 'make-tea-1');
    });
    expect(starting(s, 'craft')).toEqual(['craft:make-sword-1:sympathy:a1:0']);
    s.answer('craft:make-sword-1:sympathy:a1:0');
    expect(score(s)).toBe(2);
    expect(starting(s, 'craft')).toEqual([]);
  });
  test('law 8.2.2: as defender they deal the higher roll, as attacker the lower', () => {
    const hits = (attacker: Seat) => {
      const s = visiting(
        (x) => {
          put(x, 0, 'warrior', 'a1', 5);
          put(x, 1, 'warrior', 'a1', 5);
          loadDice(x, 1, 3);
        },
        (c) => startBattle(c, attacker, 1 - attacker, 'a1'),
      );
      const [roll] = s.find('diceRolled');
      return [roll?.hits.attacker.rolled, roll?.hits.defender.rolled];
    };
    expect(hits(0)).toEqual([1, 3]);
    expect(hits(1)).toEqual([3, 1]);
  });
});

describe('the supporters stack', () => {
  const full = (x: GameState) => support(x, 0, fox1, fox2, fox3, rabbit1, rabbit2);

  test('law 8.5.2: any card from the hand becomes a supporter', () => {
    const s = daylight((x) => deal(x, 0, fox1, bird1));
    expect(starting(s, 'mobilize')).toEqual([`mobilize:${fox1}`, `mobilize:${bird1}`]);
    expect(option(s, `mobilize:${fox1}`)?.to).toEqual({ at: 'pile', seat: 0, pile: 'supporters' });
    s.answer(`mobilize:${fox1}`);
    expect([supporters(s), s.state.hands[0]]).toEqual([[fox1], [bird1]]);
    expect(s.sentTo(1)).not.toContain(fox1);
    s.answer(`mobilize:${bird1}`);
    expect(reason(s, 'mobilize')).toBe('You have no cards in your hand.');
  });
  test('law 8.2.3.1: without a base the stack holds five, and a sixth supporter is discarded', () => {
    const s = daylight((x) => {
      full(x);
      deal(x, 0, mouse1);
    });
    expect(option(s, `mobilize:${mouse1}`)).toMatchObject({
      label: 'Mobilize Make sword (your stack is full, so it is discarded)',
      to: { at: 'discard' },
    });
    s.answer(`mobilize:${mouse1}`);
    expect(supporters(s)).toHaveLength(5);
    expect(s.state.discard).toEqual([mouse1]);
  });
  test('law 8.2.3.1: with a base there is no limit', () => {
    const s = daylight((x) => {
      full(x);
      put(x, 0, 'base-fox', 'a1');
      deal(x, 0, mouse1, mouse2);
    });
    s.answer(`mobilize:${mouse1}`).answer(`mobilize:${mouse2}`);
    expect(supporters(s)).toHaveLength(7);
  });
  test('law 3.3.3: a dominance card that is spent or does not fit becomes available', () => {
    const s = daylight(
      (x) => {
        full(x);
        deal(x, 0, 'dominance-fox');
      },
      ['birds', 'cats'],
    );
    s.answer('mobilize:dominance-fox');
    expect([s.state.available, s.state.discard]).toEqual([['dominance-fox'], []]);
    const spent = birdsong((x) => support(x, 0, 'dominance-fox'), ['birds', 'cats']);
    spent.answer('spread:a1');
    expect(spent.state.available).toEqual(['dominance-fox']);
  });
});

describe('revolt', () => {
  const sympathetic = (...places: ClearingId[]) => {
    return (x: GameState) => {
      for (const at of places) put(x, 0, 'sympathy', at);
    };
  };

  test('law 8.4.1.1: in a sympathetic clearing that matches a base on the board', () => {
    const s = birdsong((x) => {
      sympathetic('a1', 'b2', 'c1', 'b3')(x);
      put(x, 0, 'base-mouse', 'c1');
      support(x, 0, ...BIRDS);
    });
    // The mouse base is placed already (FAQ on 8.4.1), and c2 has no sympathy.
    expect(starting(s, 'revolt')).toEqual(['revolt:a1', 'revolt:b2']);
    expect(summaryOf(s).revolts).toEqual(['a1', 'b2']);
    expect(option(s, 'revolt:a1')).toMatchObject({
      subject: { type: 'piece', seat: 0, kind: 'building', name: 'base-fox' },
      from: { at: 'supply', seat: 0 },
      to: { at: 'clearing', clearing: 'a1' },
    });
  });
  test('law 8.4.1.1: not where a base is, whatever its suit', () => {
    const s = birdsong((x) => {
      sympathetic('a1', 'b2')(x);
      put(x, 0, 'base-mouse', 'a1');
      support(x, 0, fox1, fox2);
    });
    expect(starting(s, 'revolt')).toEqual(['revolt:b2']);
  });
  test('law 8.4.1.2: two supporters of its suit, with birds as any, and the player chooses which', () => {
    const at = (...cards: CardId[]) =>
      birdsong((x) => {
        sympathetic('a1')(x);
        support(x, 0, ...cards);
      });
    const none = at(fox1, rabbit1, mouse1);
    expect(starting(none, 'revolt')).toEqual([]);
    expect(none.decision().prompt).toBe('Spread sympathy, as often as you can.');
    const only = at(fox1, rabbit1, bird1);
    expect(only.decision().prompt).toContain('Revolt or spread sympathy');
    expect(option(only, 'revolt:a1')?.label).toBe('Revolt with Make boot and sappers-1');
    expect(choices(only, 'revolt:a1')).toBeUndefined();
    only.answer('revolt:a1');
    expect([supporters(only), only.state.discard]).toEqual([[rabbit1], [fox1, bird1]]);

    const s = at(fox1, rabbit1, bird1, bird2);
    expect(choices(s, 'revolt:a1')).toEqual({ size: 2, of: [fox1, bird1, bird2] });
    expect(() => s.answer('revolt:a1', [fox1, rabbit1])).toThrow('illegal-param');
    s.answer('revolt:a1', [bird1, bird2]);
    expect(supporters(s)).toEqual([fox1, rabbit1]);
  });
  test('law 8.4.1.3: enemies go, then the base, the warriors and an officer come', () => {
    const s = birdsong((x) => {
      sympathetic('a1', 'b2', 'b1')(x);
      put(x, 0, 'warrior', 'a1');
      put(x, 1, 'warrior', 'a1', 4);
      put(x, 1, 'roost', 'a1');
      put(x, 1, 'warrior', 'b2');
      support(x, 0, fox1, fox2);
    });
    s.answer('revolt:a1');
    expect(s.state.board.a1).toMatchObject({
      // One for each sympathetic fox clearing, next to the one that was there.
      warriors: { 0: 3 },
      buildings: [{ seat: 0, name: 'base-fox' }],
      tokens: [{ seat: 0, name: 'sympathy' }],
    });
    expect(warriors(s, 'b2', 1)).toBe(1);
    expect([boxed(s), inSupply(s.g, 0, 'warrior'), score(s)]).toEqual([1, 6, 1]);
    expect(summaryOf(s)).toMatchObject({
      bases: { fox: true, rabbit: false, mouse: false },
      capacity: null,
      revolts: ['b1'],
      draw: 2,
    });
    expect(s.find('faction').map((e) => e.event)).toEqual([{ type: 'revolt', at: 'a1' }]);
    expect(s.order('piecesRemoved', 'scored', 'piecesPlaced', 'warriorsBoxed')).toEqual([
      'piecesRemoved',
      'scored',
      'piecesPlaced',
      'piecesPlaced',
      'warriorsBoxed',
    ]);
  });
  test('law 3.2.1: a point for each building and token, all removed at once', () => {
    const s = birdsong(
      (x) => {
        sympathetic('b2')(x);
        put(x, 1, 'roost', 'b2');
        put(x, 2, 'workshop', 'b2');
        put(x, 2, 'keep', 'b2');
        support(x, 0, fox1, fox2);
      },
      ['birds', 'cats'],
    );
    s.answer('revolt:b2');
    expect(s.find('piecesRemoved')).toHaveLength(1);
    expect(score(s)).toBe(3);
  });
  test('law 2.2.3: buildings filled the clearing next to its ruin, and the base takes their place', () => {
    const s = birdsong(
      (x) => {
        sympathetic('b1')(x);
        put(x, 1, 'roost', 'b1');
        support(x, 0, rabbit1, rabbit2);
      },
      ['birds', 'cats'],
    );
    s.answer('revolt:b1');
    expect(placesOf(s.g, 0, 'base-rabbit')).toEqual(['b1']);
    expect(s.state.board.b1?.ruin).not.toBeNull();
  });
  test('law 6.2.3 and 9.2.2.1: what the removal sets off comes before the base', () => {
    const s = birdsong(
      (x) => {
        sympathetic('a1')(x);
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 1, 'keep', 'c3');
        deal(x, 1, fox3);
        put(x, 2, 'pawn', 'a1');
        equip(x, 2, 'sword', 'tea');
        support(x, 0, fox1, fox2);
      },
      ['cats', 'rogue'],
    );
    s.answer('revolt:a1');
    // Law 1.1.3: the Alliance is taking the turn, so it says what is first.
    expect(s.asked).toEqual(['0 triggers.order']);
    s.answer('next:1');
    expect(s.state.seats[2]?.items.every((i) => i.damaged)).toBe(true);
    expect(s.asked).toEqual(['1 cats.hospitals']);
    expect(placesOf(s.g, 0, 'base-fox')).toEqual([]);
    s.answer(`heal:${fox3}`);
    expect(warriors(s, 'c3', 1)).toBe(2);
    expect(placesOf(s.g, 0, 'base-fox')).toEqual(['a1']);
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('law 1.5.4: with too few warriors, the clearing comes before the officer', () => {
    const s = birdsong((x) => {
      sympathetic('a1', 'b2', 'c3')(x);
      put(x, 0, 'warrior', 'c1', 8);
      support(x, 0, fox1, fox2);
    });
    s.answer('revolt:a1');
    expect([warriors(s, 'a1'), boxed(s), inSupply(s.g, 0, 'warrior')]).toEqual([2, 0, 0]);
  });
  test('law 21.8: the pieces of a partner stay', () => {
    const s = birdsong(
      (x) => {
        sympathetic('a1')(x);
        put(x, 1, 'warrior', 'a1');
        put(x, 2, 'pawn', 'a1');
        equip(x, 2, 'sword');
        support(x, 0, fox1, fox2);
        const rogue = x.seats[2];
        if (rogue) rogue.victory = { type: 'coalition', card: 'dominance-fox', with: 0 };
      },
      ['birds', 'rogue'],
    );
    s.answer('revolt:a1');
    expect(warriors(s, 'a1', 1)).toBe(0);
    expect(s.state.seats[2]?.items[0]?.damaged).toBe(false);
  });
  test('law 8.4.1: any number of times, one for each base', () => {
    const s = birdsong((x) => {
      sympathetic('a1', 'b2', 'b1', 'c1')(x);
      support(x, 0, fox1, fox2, rabbit1, rabbit2, mouse1);
    });
    s.answer('revolt:a1').answer('revolt:b1');
    expect(reason(s, 'revolt')).toBe(
      'You need 2 supporters matching a clearing with sympathy and without its base.',
    );
    expect([boxed(s), summaryOf(s).draw]).toEqual([2, 3]);
  });
  test('law 8.4.1.1: the player is told what is missing', () => {
    const none = birdsong((x) => support(x, 0, fox1, fox2));
    expect(reason(none, 'revolt')).toBe(
      'You have no sympathy in a clearing that matches a base on your board.',
    );
    const all = birdsong((x) => {
      sympathetic('a1')(x);
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'base-rabbit', 'b1');
      put(x, 0, 'base-mouse', 'c1');
    });
    expect(reason(all, 'revolt')).toBe('All your bases are on the map.');
  });
  test('law 8.4: revolts come before sympathy', () => {
    const s = birdsong((x) => {
      sympathetic('a1')(x);
      support(x, 0, fox1, fox2, bird1, rabbit1);
    });
    s.answer('spread:b1', [rabbit1]);
    expect(starting(s, 'revolt')).toEqual([]);
    expect(reason(s, 'revolt')).toBe('You can only revolt before you spread sympathy.');
    expect(starting(s, 'spread')).toEqual(['spread:c1', 'spread:a2', 'spread:b2']);
  });
});

describe('spreading sympathy', () => {
  test('law 8.4.2.1: the first token goes anywhere', () => {
    const s = birdsong((x) => support(x, 0, bird1));
    expect(starting(s, 'spread')).toHaveLength(9);
  });
  test('law 8.4.2.1 and 8.2.5.1: then next to sympathy, and only one in each clearing', () => {
    const s = birdsong((x) => {
      put(x, 0, 'sympathy', 'a1');
      put(x, 0, 'sympathy', 'b1');
      support(x, 0, bird1);
    });
    expect(starting(s, 'spread')).toEqual(['spread:c1', 'spread:a2', 'spread:b2']);
  });
  test('law 6.2.2: not at the keep', () => {
    const s = birdsong(
      (x) => {
        put(x, 1, 'keep', 'a1');
        support(x, 0, bird1);
      },
      ['cats'],
    );
    expect(starting(s, 'spread')).toHaveLength(8);
    expect(s.options()).not.toContain('spread:a1');
  });
  test('law 8.4.2.2: supporters of its suit, and the player chooses which', () => {
    const s = birdsong((x) => support(x, 0, fox1, fox2, bird1, rabbit1));
    expect(choices(s, 'spread:a1')).toEqual({ size: 1, of: [fox1, fox2, bird1] });
    s.answer('spread:a1', [fox2]);
    expect([supporters(s), s.state.discard]).toEqual([[fox1, bird1, rabbit1], [fox2]]);
    expect(tokensAt(s.g, 'a1', 0, 'sympathy')).toBe(1);
  });
  test('law 8.4.2.2 and 8.4.2.3: cost and points follow the track', () => {
    const order = ['b2', 'a1', 'b1', 'c1', 'a2', 'c2', 'a3', 'b3', 'c3'];
    const seen = order.map((next, placed) => {
      const s = birdsong((x) => {
        for (const at of order.slice(0, placed)) put(x, 0, 'sympathy', at);
        support(x, 0, ...BIRDS);
      });
      const cost = (choices(s, `spread:${next}`) as { size: number }).size;
      s.answer(`spread:${next}`, BIRDS.slice(0, cost));
      return [cost, score(s)];
    });
    expect(seen).toEqual([
      [1, 0],
      [1, 1],
      [1, 1],
      [2, 1],
      [2, 2],
      [2, 2],
      [3, 3],
      [3, 4],
      [3, 4],
    ]);
  });
  test('law 8.4.2.2.1: one more under martial law, for three warriors of one player', () => {
    const cost = (arrange: Arrange) => {
      const s = birdsong(
        (x) => {
          arrange(x);
          support(x, 0, fox1, fox2, fox3);
        },
        ['birds', 'cats'],
      );
      const { size } = choices(s, 'spread:a1') as { size: number };
      const { note } = s.decision().options.find((o) => o.id === 'spread:a1') as Option;
      expect(note).toBe(size > 1 ? '1 extra supporter' : undefined);
      return size;
    };
    expect(cost((x) => put(x, 1, 'warrior', 'a1', 2))).toBe(1);
    expect(cost((x) => put(x, 1, 'warrior', 'a1', 3))).toBe(2);
    expect(cost((x) => [1, 2].forEach((seat) => void put(x, seat, 'warrior', 'a1', 3)))).toBe(2);
    expect(cost((x) => [1, 2].forEach((seat) => void put(x, seat, 'warrior', 'a1', 2)))).toBe(1);
    expect(cost((x) => put(x, 0, 'warrior', 'a1', 3))).toBe(1);
  });
  test('law 8.4.2.2: the player is told what is missing', () => {
    const none = birdsong(() => {});
    expect(reason(none, 'spread')).toBe('You have no supporters.');
    const poor = birdsong((x) => {
      put(x, 0, 'sympathy', 'c2');
      support(x, 0, rabbit1);
    });
    expect(starting(poor, 'spread')).toEqual([]);
    expect(reason(poor, 'spread')).toMatch(/^The next token costs 1 supporter matching its clearing/);
  });
  test('law 8.4.2.1: with every token placed there is none left', () => {
    const s = birdsong((x) => {
      const st = x.seats[0];
      if (st) st.supply.sympathy = 0;
      support(x, 0, bird1);
    });
    expect(reason(s, 'spread')).toBe('All your sympathy tokens are on the map.');
    expect(summaryOf(s).sympathy).toEqual({ placed: 10, cost: null, points: null });
  });
  test('others see the same menu whatever the supporters are', () => {
    const seen = (...cards: CardId[]) => {
      const s = birdsong((x) => {
        put(x, 0, 'sympathy', 'c2');
        support(x, 0, ...cards);
      });
      return s.sentTo(1);
    };
    expect(seen(rabbit1, rabbit2)).toBe(seen(bird1, bird2));
  });
});

describe('training', () => {
  test('law 8.5.3: a card matching the clearing of a base makes an officer', () => {
    const s = daylight((x) => {
      put(x, 0, 'base-fox', 'a1');
      deal(x, 0, fox1, rabbit1, bird1);
    });
    expect(starting(s, 'train')).toEqual([`train:${fox1}`, `train:${bird1}`]);
    s.answer(`train:${fox1}`).answer(`train:${bird1}`);
    expect([boxed(s), inSupply(s.g, 0, 'warrior'), s.state.discard]).toEqual([2, 8, [fox1, bird1]]);
    expect(reason(s, 'train')).toBe('You have no card that matches the clearing of one of your bases.');
  });
  test('law 8.5.3: not without a base or a warrior', () => {
    const none = daylight((x) => {
      put(x, 0, 'sympathy', 'a1');
      deal(x, 0, fox1);
    });
    expect(reason(none, 'train')).toBe('You have no base on the map.');
    const out = daylight((x) => {
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'warrior', 'a1', 10);
      deal(x, 0, fox1);
    });
    expect(starting(out, 'train')).toEqual([]);
    expect(reason(out, 'train')).toBe('You have no warriors left in your supply.');
  });
  test('law 8.5: in any order and number', () => {
    const s = daylight((x) => {
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'sympathy', 'a1');
      deal(x, 0, fox1, fox2, fox3, bird1);
    });
    s.answer(`mobilize:${bird1}`).answer(`train:${fox1}`);
    s.answer(`craft:${fox2}:sympathy:a1:0`).answer(`train:${fox3}`).answer('end');
    expect([boxed(s), supporters(s)]).toEqual([2, [bird1]]);
    expect(s.state.turn.phase).toBe('evening');
  });
});

describe('evening', () => {
  const withOfficers = (count: number, arrange: Arrange, others?: FactionId[]) =>
    evening((x) => {
      officers(x, 0, count);
      arrange(x);
    }, others);

  test('law 8.6.1: one operation for each officer, of any kind', () => {
    const s = withOfficers(4, (x) => {
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'warrior', 'a1', 2);
      put(x, 1, 'warrior', 'b2');
      loadDice(x, 0, 0);
    });
    expect(summaryOf(s).operationsLeft).toBe(4);
    s.answer('recruit:a1');
    expect(warriors(s, 'a1')).toBe(3);
    s.answer('move:a1:b2', 2);
    expect(warriors(s, 'b2')).toBe(2);
    expect(summaryOf(s).operationsLeft).toBe(2);
    s.answer('battle:b2:1');
    expect(s.find('battleStarted')).toHaveLength(1);
    s.answer('organize:b2');
    expect([warriors(s, 'b2'), tokensAt(s.g, 'b2', 0)]).toEqual([1, 1]);
    expect(s.state.turn.seat).toBe(1);
    expect(summaryOf(s).operationsLeft).toBeNull();
  });
  test('law 8.6.1: they may stop early, and without officers there is nothing to ask', () => {
    const s = withOfficers(2, () => {});
    s.answer('end');
    expect(s.state.turn.seat).toBe(1);
    expect(withOfficers(0, () => {}).state.turn.seat).toBe(1);
  });
  test('law 8.6.1: officers lost on the way take their operations with them', () => {
    const s = withOfficers(5, (x) => {
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'warrior', 'a1');
      put(x, 1, 'warrior', 'a1', 5);
      loadDice(x, 3, 3);
    });
    s.answer('recruit:a1').answer('battle:a1:1');
    // Three hits on two warriors and the base. Three of the five officers are gone, and two operations were taken.
    expect(placesOf(s.g, 0, 'base-fox')).toEqual([]);
    expect(boxed(s)).toBe(2);
    expect(s.state.turn.seat).toBe(1);
  });
  test('law 8.6.1.3: recruit at any base, if a warrior is left', () => {
    const s = withOfficers(2, (x) => {
      put(x, 0, 'base-fox', 'a1');
      put(x, 0, 'base-mouse', 'c1');
      put(x, 0, 'warrior', 'b2', 7);
    });
    expect(starting(s, 'recruit')).toEqual(['recruit:a1', 'recruit:c1']);
    s.answer('recruit:c1');
    expect(reason(s, 'recruit')).toBe('You have no warriors left in your supply.');
    expect(
      reason(
        withOfficers(1, () => {}),
        'recruit',
      ),
    ).toBe('You have no base on the map.');
  });
  test('law 8.6.1.4: organize where they have a warrior and no sympathy, next to it or not', () => {
    const s = withOfficers(
      2,
      (x) => {
        put(x, 0, 'warrior', 'a1');
        put(x, 0, 'warrior', 'c3');
        put(x, 0, 'warrior', 'c1');
        put(x, 0, 'sympathy', 'c1');
        put(x, 0, 'warrior', 'a3');
        put(x, 1, 'keep', 'a3');
      },
      ['cats'],
    );
    expect(starting(s, 'organize')).toEqual(['organize:a1', 'organize:c3']);
    s.answer('organize:c3');
    // The second token scores 1. Nothing is spent, and removing their own warrior scores nothing.
    expect([score(s), warriors(s, 'c3'), inSupply(s.g, 0, 'warrior')]).toEqual([1, 0, 5]);
    expect(tokensAt(s.g, 'c3', 0, 'sympathy')).toBe(1);
  });
  test('law 8.6.1.4: not without a token', () => {
    const s = withOfficers(1, (x) => {
      put(x, 0, 'warrior', 'a1');
      const st = x.seats[0];
      if (st) st.supply.sympathy = 0;
    });
    expect(reason(s, 'organize')).toBe('All your sympathy tokens are on the map.');
  });
  test('law 8.6.2: one card, and one more for each base, down to five', () => {
    const drawn = (...bases: string[]) => {
      const s = evening((x) => bases.forEach((name, i) => void put(x, 0, name, ['a1', 'b1', 'c1'][i] ?? '')));
      return s.state.hands[0]?.length;
    };
    expect([drawn(), drawn('base-fox'), drawn('base-fox', 'base-rabbit', 'base-mouse')]).toEqual([1, 2, 4]);
    const s = withOfficers(2, (x) => deal(x, 0, ...FOXES.slice(0, 5)));
    s.answer('end');
    expect(s.asked).toEqual(['0 hand.discard']);
    expect(s.decision().lawRef).toBe('8.6.2');
    expect(summaryOf(s).operationsLeft).toBe(0);
    s.answer('discard', [fox1]);
    expect(s.state.hands[0]).toHaveLength(5);
  });
});

describe('losing a base', () => {
  /** The Alliance in seat 1 loses everything in these clearings. */
  const lose = (arrange: Arrange, ...clearings: ClearingId[]) =>
    visiting(arrange, (c) => removeAllEnemies(c, 0, clearings));

  test('law 8.2.4: supporters of its suit and birds go, and half of the officers, rounded up', () => {
    const left = (count: number) => {
      const s = lose((x) => {
        put(x, 1, 'base-fox', 'a1');
        put(x, 1, 'base-mouse', 'c1');
        officers(x, 1, count);
        support(x, 1, fox1, rabbit1, bird1, fox2, mouse1);
      }, 'a1');
      expect(supporters(s, 1)).toEqual([rabbit1, mouse1]);
      expect(s.state.discard).toEqual([fox1, bird1, fox2]);
      return boxed(s, 1);
    };
    expect([0, 1, 2, 3, 5].map(left)).toEqual([0, 0, 1, 1, 2]);
  });
  test('law 8.2.4: without another base they choose which five to keep', () => {
    const s = lose((x) => {
      put(x, 1, 'base-fox', 'a1');
      support(x, 1, ...RABBITS, mouse1, mouse2, fox1);
    }, 'a1');
    expect(s.asked).toEqual(['1 alliance.supporters']);
    expect(choices(s, 'discard')).toEqual({ size: 2, of: [...RABBITS, mouse1, mouse2] });
    s.answer('discard', [rabbit1, mouse1]);
    expect(supporters(s, 1)).toEqual([...RABBITS.slice(1), mouse2]);
    expect(s.state.discard).toEqual([fox1, rabbit1, mouse1]);
  });
  test('law 8.2.4: with another base they keep more than five', () => {
    const s = lose((x) => {
      put(x, 1, 'base-fox', 'a1');
      put(x, 1, 'base-mouse', 'c1');
      support(x, 1, ...RABBITS, mouse1, mouse2);
    }, 'a1');
    expect(s.asked).toEqual(['0 idle']);
    expect(supporters(s, 1)).toHaveLength(7);
  });
  test('law 8.2.4: several at once count one after another', () => {
    const s = lose(
      (x) => {
        put(x, 1, 'base-fox', 'a1');
        put(x, 1, 'base-mouse', 'c1');
        officers(x, 1, 5);
        support(x, 1, ...RABBITS, fox1, mouse1, bird1);
      },
      'a1',
      'c1',
    );
    expect([boxed(s, 1), supporters(s, 1)]).toEqual([1, RABBITS]);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 8.2.4: a base can be placed again by another revolt', () => {
    const s = lose((x) => put(x, 1, 'base-fox', 'a1'), 'a1');
    expect(inSupply(s.g, 1, 'base-fox')).toBe(1);
    expect(summaryOf(s, 1).bases.fox).toBe(false);
  });
});

describe('outrage', () => {
  const sympathyAt =
    (...places: ClearingId[]) =>
    (x: GameState) => {
      for (const at of places) put(x, 1, 'sympathy', at);
    };

  test('law 8.2.6: moving warriors in costs one card that matches, however many move', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 0, 'warrior', 'b1', 4);
        deal(x, 0, fox1, rabbit1, bird1);
      },
      march(0, 'b1', 'a1', 3),
    );
    expect(s.asked).toEqual(['0 alliance.outrage']);
    expect(s.options()).toEqual([`give:${fox1}`, `give:${bird1}`]);
    expect(s.decision().prompt).toBe(
      'Outrage! You moved warriors into Fox a1. Give the Alliance a fox or bird card.',
    );
    expect(option(s, `give:${fox1}`)?.to).toEqual({ at: 'pile', seat: 1, pile: 'supporters' });
    expect(s.find('faction').map((e) => e.event)).toEqual([{ type: 'outrage', payer: 0, at: 'a1' }]);
    s.answer(`give:${bird1}`);
    expect([supporters(s, 1), s.state.hands[0]]).toEqual([[bird1], [fox1, rabbit1]]);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 8.2.6: whoever would owe a card is told before they move or battle', () => {
    const { g } = visiting(sympathyAt('a1'));
    const told = (o: Partial<Option>) =>
      g.rules.factions.alliance?.hooks?.foretells?.(g, { seat: 1, card: null }, 0, {
        id: 'x',
        action: 'move',
        label: '',
        ...o,
      });
    const [a1, b1] = (['a1', 'b1'] as const).map((clearing) => ({ at: 'clearing', clearing }) as const);
    const warrior = { type: 'warrior', seat: 0 } as const;
    expect(told({ subject: warrior, from: b1, to: a1 })).toBe(
      'There is sympathy there, so you will owe the Alliance a fox or bird card for Outrage.',
    );
    expect(told({ subject: warrior, from: a1, to: b1 })).toBeNull();
    expect(told({ subject: warrior, from: { at: 'supply', seat: 0 }, to: a1 })).toBeNull();
    expect(told({ action: 'battle', to: a1, target: 1 })).toBe(
      'If you remove the sympathy, you will owe the Alliance a fox or bird card for Outrage.',
    );
    expect(told({ action: 'battle', to: a1, target: 2 })).toBeNull();
    expect(told({ action: 'battle', to: b1, target: 1 })).toBeNull();
    // Command Warren.
    expect(told({ action: 'use:command-warren-mouse-1', to: a1, target: 1 })).toMatch(/^If you remove/);
  });
  test('law 8.2.6: whoever crafts a favor is told what it will cost them', () => {
    const told = (card: CardId) => {
      const { g } = visiting(sympathyAt('a1'));
      const effects = Object.fromEntries(favors.map((f) => [f.id, f]));
      return g.rules.factions.alliance?.hooks?.foretells?.(
        { ...g, rules: { ...g.rules, effects } },
        { seat: 1, card: null },
        0,
        { id: 'x', action: 'craft', label: '', subject: { type: 'card', card } },
      );
    };
    expect(told('favor-of-the-foxes-fox-1')).toBe(
      'It removes sympathy, so you will owe the Alliance a fox or bird card for Outrage.',
    );
    expect(told('favor-of-the-mice-mouse-1')).toBeNull();
    expect(told(fox1)).toBeNull();
  });
  test('law 8.2.6: moving out, or placing warriors, costs nothing', () => {
    const out = visiting(
      (x) => {
        sympathyAt('b1')(x);
        put(x, 0, 'warrior', 'b1');
        deal(x, 0, fox1);
      },
      march(0, 'b1', 'a1'),
    );
    expect(out.asked).toEqual(['0 idle']);
    const placed = visiting(
      (x) => {
        sympathyAt('a1')(x);
        deal(x, 0, fox1);
      },
      (c) => {
        placePieces(c, 0, 'warrior', 'a1', 2);
      },
    );
    expect(placed.asked).toEqual(['0 idle']);
  });
  test('law 8.2.6: without a match they show their hand to the Alliance alone, who draws', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 0, 'warrior', 'b1');
        deal(x, 0, rabbit1, mouse1);
      },
      march(0, 'b1', 'a1'),
      ['cats'],
    );
    const top = s.state.deck.at(-1) ?? '';
    expect(s.options()).toEqual(['decline']);
    expect(reason(s, 'give')).toBe('You have no fox or bird card.');
    expect(s.decision().prompt).toBe(
      'Outrage in Fox a1! You have no fox or bird card, so you must show the Alliance your hand.',
    );
    s.answer('decline');
    expect(s.find('handShown')).toEqual([{ type: 'handShown', seat: 0, to: 1, cards: [rabbit1, mouse1] }]);
    expect(s.state.hands[0]).toEqual([rabbit1, mouse1]);
    expect(supporters(s, 1)).toEqual([top]);
    for (const card of [rabbit1, mouse1]) {
      expect(s.sentTo(1)).toContain(card);
      for (const viewer of [2, null]) expect(s.sentTo(viewer)).not.toContain(card);
    }
    for (const viewer of [0, 2, null]) expect(s.sentTo(viewer)).not.toContain(top);
  });
  test('law 8.2.6: with a match they cannot decline', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 0, 'warrior', 'b1');
        deal(x, 0, fox1);
      },
      march(0, 'b1', 'a1'),
    );
    expect(s.options()).toEqual([`give:${fox1}`]);
  });
  test('law 8.2.6: with no cards at all the Alliance draws at once', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 0, 'warrior', 'b1');
      },
      march(0, 'b1', 'a1'),
    );
    expect(s.asked).toEqual(['0 idle']);
    expect(s.find('handShown')).toEqual([]);
    expect(supporters(s, 1)).toHaveLength(1);
  });
  test('others cannot tell whether the payer holds a match, until they answer', () => {
    const asked = (card: CardId, viewer: Seat | null) =>
      visiting(
        (x) => {
          sympathyAt('a1')(x);
          put(x, 0, 'warrior', 'b1');
          deal(x, 0, card);
        },
        march(0, 'b1', 'a1'),
        ['cats'],
      ).sentTo(viewer);
    for (const viewer of [null, 1, 2]) expect(asked(fox1, viewer)).toBe(asked(rabbit1, viewer));
  });
  test('law 8.2.3.1: a full stack sends the card to the discard pile, where everyone sees it', () => {
    const full = (hand: CardId[]) =>
      visiting(
        (x) => {
          sympathyAt('a1')(x);
          put(x, 0, 'warrior', 'b1');
          support(x, 1, ...RABBITS);
          deal(x, 0, ...hand);
        },
        march(0, 'b1', 'a1'),
      );
    const s = full([fox1]);
    expect(s.decision().prompt).toContain('Their stack is full, so it will be discarded.');
    expect(option(s, `give:${fox1}`)?.to).toEqual({ at: 'discard' });
    s.answer(`give:${fox1}`);
    expect([supporters(s, 1), s.state.discard]).toEqual([RABBITS, [fox1]]);
    expect(s.sentTo(null)).toContain(fox1);
    const drawn = full([mouse1]);
    const top = drawn.state.deck.at(-1);
    drawn.answer('decline');
    expect(drawn.state.discard).toEqual([top]);
  });
  test('law 8.2.6 and 1.5.5: whoever is forced to move pays, and the Alliance never pays itself', () => {
    const forced = (seat: Seat) =>
      visiting(
        (x) => {
          sympathyAt('a1')(x);
          put(x, seat, 'warrior', 'b1');
          deal(x, 0, fox1);
          deal(x, 1, fox2);
          deal(x, 2, fox3);
        },
        march(seat, 'b1', 'a1'),
        ['cats'],
      ).asked;
    expect(forced(2)).toEqual(['2 alliance.outrage']);
    expect(forced(1)).toEqual(['0 idle']);
  });
  test('law 9.2.2: a pawn moves in for free, but pays for removing sympathy', () => {
    const pawn = (run: NonNullable<Run>) =>
      new Scene(
        ['rogue', 'alliance'],
        (x) => {
          sympathyAt('a1')(x);
          put(x, 0, 'pawn', 'b1');
          deal(x, 0, fox1);
        },
        run,
      ).asked;
    const pieces = [{ seat: 0, kind: 'pawn' as const, count: 1 }];
    expect(
      pawn((c) => movePieces(c, { actor: 0, from: inClearing('b1'), to: inClearing('a1'), pieces })),
    ).toEqual(['0 idle']);
    expect(pawn((c) => removeAllEnemies(c, 0, ['a1']))).toEqual(['0 alliance.outrage']);
  });
  test('law 8.2.6: a Favor pays one card for each token, one after another', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1', 'b2', 'c3')(x);
        deal(x, 0, fox1, bird1, rabbit1);
      },
      (c) => removeAllEnemies(c, 0, ['a1', 'b2', 'c3']),
    );
    expect(score(s)).toBe(3);
    expect(s.asked).toEqual(['0 alliance.outrage']);
    s.answer(`give:${bird1}`);
    expect(s.decision().prompt).toContain('You removed sympathy from Fox b2.');
    s.answer(`give:${fox1}`);
    expect(s.options()).toEqual(['decline']);
    s.answer('decline');
    expect(supporters(s, 1)).toHaveLength(3);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 8.2.6: each token asks for the suit of its own clearing', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1', 'b1')(x);
        deal(x, 0, fox1, rabbit1);
      },
      (c) => removeAllEnemies(c, 0, ['a1', 'b1']),
    );
    expect(s.options()).toEqual([`give:${fox1}`]);
    s.answer(`give:${fox1}`);
    expect(s.options()).toEqual([`give:${rabbit1}`]);
  });
  test('law 8.2.6: the Alliance giving up its own token sets nothing off', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        deal(x, 1, fox1);
      },
      (c) => payPieces(c, [{ seat: 1, kind: 'token', name: 'sympathy', count: 1, at: 'a1' }]),
    );
    expect(s.asked).toEqual(['0 idle']);
  });
  test('law 4.3.6: in battle the Alliance puts Outrage and the loss of its base in order', () => {
    const attacked = () =>
      visiting(
        (x) => {
          sympathyAt('a1')(x);
          put(x, 1, 'base-fox', 'a1');
          put(x, 0, 'warrior', 'a1', 4);
          support(x, 1, fox2);
          deal(x, 0, fox1);
          loadDice(x, 3, 3);
        },
        (c) => startBattle(c, 0, 1, 'a1'),
      );
    const s = attacked();
    expect(s.asked).toEqual(['1 triggers.order']);
    expect(s.decision().options.map((o) => o.label)).toEqual([
      'Loss of the base in Fox a1',
      'Outrage in Fox a1',
    ]);
    s.answer('next:0').answer(`give:${fox1}`);
    expect(supporters(s, 1)).toEqual([fox1]);
    const other = attacked().answer('next:1').answer(`give:${fox1}`);
    expect(supporters(other, 1)).toEqual([]);
  });
  test('law 1.1.3: outside battle whoever takes the turn does', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 1, 'base-fox', 'a1');
        deal(x, 0, fox1);
      },
      (c) => removeAllEnemies(c, 0, ['a1']),
    );
    expect(s.asked).toEqual(['0 triggers.order']);
  });
  test('law 8.2.6: a defender who removes sympathy in the turn of the Alliance pays too', () => {
    const s = evening((x) => {
      officers(x, 0, 1);
      put(x, 0, 'warrior', 'a1');
      put(x, 0, 'sympathy', 'a1');
      put(x, 1, 'warrior', 'a1', 4);
      loadDice(x, 2, 2);
      deal(x, 1, fox1);
    });
    s.answer('battle:a1:1');
    while (s.asked[0] === '1 battle.ambush') s.answer('decline');
    expect(s.asked).toEqual(['1 alliance.outrage']);
    s.answer(`give:${fox1}`);
    expect(supporters(s)).toEqual([fox1]);
  });
  test('law 4.3.6: hits fall on sympathy only after every warrior', () => {
    const s = visiting(
      (x) => {
        sympathyAt('a1')(x);
        put(x, 1, 'warrior', 'a1', 2);
        put(x, 0, 'warrior', 'a1', 4);
        loadDice(x, 1, 1);
        deal(x, 0, fox1);
      },
      (c) => startBattle(c, 0, 1, 'a1'),
    );
    // One hit from the dice and one from the birds' leader.
    expect([warriors(s, 'a1', 1), tokensAt(s.g, 'a1', 1), s.asked]).toEqual([0, 1, ['0 idle']]);
  });
  test('law 6.2.3 and 4.3.6: hospitals and Outrage both follow, and the player on turn chooses the side', () => {
    const s = new Scene(
      ['cats', 'alliance'],
      (x) => {
        sympathyAt('a1')(x);
        put(x, 1, 'warrior', 'a1');
        put(x, 0, 'keep', 'c3');
        put(x, 0, 'warrior', 'a1', 4);
        deal(x, 0, fox1);
        loadDice(x, 2, 2);
      },
      (c) => startBattle(c, 0, 1, 'a1'),
    );
    expect(s.asked).toEqual(['0 triggers.side']);
    s.answer('side:attacker').answer(`heal:${fox1}`);
    // Nothing is left to give.
    expect(warriors(s, 'c3')).toBe(1);
    expect(supporters(s, 1)).toHaveLength(1);
    expect(s.asked).toEqual(['0 idle']);
  });
});

test('law 1.4.1: effects at the start of a phase come before the menu, others are in it', () => {
  const start = birdsong((x) => craftFor(x, 0, 'bank-1'));
  expect(start.asked).toEqual(['0 turn.effect']);
  const any = birdsong((x) => craftFor(x, 0, 'claim-1'));
  expect(any.asked).toEqual(['0 turn.action']);
  expect(starting(any, 'use:')).toHaveLength(1);
  const late = evening((x) => {
    craftFor(x, 0, 'shoes-1');
    officers(x, 0, 1);
    put(x, 0, 'warrior', 'a1', 3);
  });
  expect(late.asked).toEqual(['0 turn.effect']);
  expect(summaryOf(late).operationsLeft).toBe(1);
});

test('law 3.1: placing sympathy can win on the spot', () => {
  const s = birdsong((x) => {
    put(x, 0, 'sympathy', 'b2');
    const st = x.seats[0];
    if (st) st.score = 29;
    support(x, 0, fox1);
  });
  s.answer('spread:a1');
  expect(s.state.winners).toEqual([0]);
  expect(summaryOf(s).operationsLeft).toBeNull();
});

test('law 1.5.4: a removal counts once, whoever else loses pieces with it', () => {
  const s = visiting(
    (x) => {
      put(x, 1, 'sympathy', 'a1');
      put(x, 2, 'warrior', 'a1');
      deal(x, 0, fox1);
    },
    (c) =>
      removePieces(c, 'effect', [
        { seat: 1, kind: 'token', name: 'sympathy', count: 1, at: 'a1', by: 0 },
        { seat: 2, kind: 'warrior', name: 'warrior', count: 1, at: 'a1', by: 0 },
      ]),
    ['birds'],
  );
  expect(s.asked).toEqual(['0 alliance.outrage']);
});
