import { describe, expect, test } from 'vitest';
import { frogCards } from '../src/content/frogCards.ts';
import type { CardId, ClearingId, DiasporaSummary, FactionId, GameState, Phase, Seat } from '../src/index.ts';
import { removeAllEnemies, startBattle, warriorsAt } from '../src/kit.ts';
import { autumnWorld, craftFor, deal, hire, loadDice, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. The river: 2, 4, 7, 9, 11. */
type Arrange = (s: GameState) => void;

/** With the frog cards in the deck and an empty Pond. */
const withFrogs = (arrange: Arrange) => (s: GameState) => {
  s.deck.push(...frogCards.map((card) => card.id));
  s.pond = [];
  arrange(s);
};
/** From the start of a phase of one player's turn. The Diaspora sits in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], turn: Seat = 0) =>
  new Scene(
    ['diaspora', ...others],
    withFrogs((s) => {
      s.turn.seat = turn;
      s.turn.phase = phase;
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    }),
    undefined,
    autumnWorld,
  );
/** Straight into a battle. */
const fight = (
  arrange: Arrange,
  attacker: Seat,
  defender: Seat,
  at: ClearingId = 'c6',
  others: FactionId[] = ['marquise'],
) =>
  new Scene(
    ['diaspora', ...others],
    withFrogs((s) => {
      s.turn.seat = attacker;
      arrange(s);
    }),
    (c) => startBattle(c, attacker, defender, at),
    autumnWorld,
  );

const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const option = (s: Scene, id: string) => s.decision().options.find((o) => o.id === id);
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const tokens = (s: Scene, at: ClearingId) => s.state.board[at]?.tokens.map((t) => t.name);
const hand = (s: Scene, seat: Seat = 0) => s.state.hands[seat];
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as DiasporaSummary;

const [FOX, _RABBIT, MOUSE, BIRD] = [
  'anvil-fox-1',
  'cobbler-rabbit-1',
  'root-tea-mouse-1',
  'armorers-bird-1',
] as const;
const [
  AMBUSH,
  DOMINANCE,
  SETTLERS,
  AGITATORS,
  MILITIAS,
  ASSIMILATE,
  STEWARDS,
  ADVOCATES,
  PARTISANS,
  COMPANIONS,
] = [
  'ambush-frog-1',
  'dominance-frog-1',
  'settlers-frog-1',
  'agitators-frog-1',
  'militias-frog-1',
  'assimilationists-frog-1',
  'stewards-frog-1',
  'advocates-frog-1',
  'frog-partisans-frog-1',
  'companions-frog-1',
] as const;

describe('law 16.3: setup', () => {
  const play = (others: FactionId[]) => {
    const s = new Scene(
      ['diaspora', ...others],
      () => {},
      (c) => c.push('diaspora.setup', 'start', { seat: 0 }),
      autumnWorld,
    );
    return s;
  };
  test('five warriors and a Peaceful enclave on the river', () => {
    const s = play(['marquise', 'eyrie']);
    expect(s.options()).toEqual(['c2', 'c4', 'c7', 'c9', 'c11'].map((at) => `start:${at}`));
    s.answer('start:c7');
    expect([warriors(s, 'c7'), tokens(s, 'c7')]).toEqual([5, ['peaceful']]);
    expect(s.state.deck.filter((card) => card.includes('-frog-'))).toHaveLength(14);
    expect(s.state.pond).toEqual([]);
  });
  test('law 16.3.3: Frog Dominance is out in a game of two', () => {
    const { deck } = play(['marquise']).answer('start:c9').state;
    expect(deck.filter((card) => card.includes('-frog-'))).toHaveLength(13);
    expect(deck).not.toContain(DOMINANCE);
  });
});

describe('law 16.2.1: enclaves', () => {
  test('a Peaceful one adds the frog suit, a Militant one covers the other', () => {
    const { clearings } = from('daylight', (x) => {
      put(x, 0, 'peaceful', 'c1');
      put(x, 0, 'militant', 'c2');
    }).view(null);
    const suits = Object.fromEntries(clearings.map((c) => [c.id, c.suits]));
    expect(suits.c1).toEqual(['fox', 'frog']);
    expect(suits.c2).toEqual(['frog']);
    expect(suits.c3).toBeUndefined();
  });
  test('law 16.2.1.1: a crafting piece makes either icon, or only a frog', () => {
    const craft = (side: string, card: CardId) =>
      from('birdsong', (x) => {
        put(x, 0, side, 'c1');
        deal(x, 0, card);
      });
    expect(starting(craft('peaceful', ASSIMILATE), 'craft')).toEqual([]);
    // Tax Collector needs any three, an Anvil a fox.
    expect(starting(craft('peaceful', FOX), 'craft')).toHaveLength(1);
    expect(starting(craft('militant', FOX), 'craft')).toEqual([]);
    for (const side of ['peaceful', 'militant'])
      expect(starting(craft(side, SETTLERS), 'craft')).toHaveLength(1);
  });
});

describe('law 16.2.3: the Pond', () => {
  const evening = (arrange: Arrange) => from('evening', arrange);
  test('frog cards go there, and the first card can come from there', () => {
    const s = evening((x) => {
      x.pond?.push(SETTLERS, AGITATORS);
      x.deck = x.deck.filter((card) => card !== SETTLERS && card !== AGITATORS);
      put(x, 0, 'peaceful', 'c1');
      put(x, 0, 'peaceful', 'c3');
    });
    expect(s.asked).toEqual(['0 card.draw']);
    s.answer('pond');
    expect(hand(s)).toHaveLength(2);
    expect(hand(s)).toContain(AGITATORS);
    expect(s.state.pond).toEqual([SETTLERS]);
  });
  test('law 16.2.3.2: it is shuffled in with the deck', () => {
    const s = evening((x) => {
      x.deck = [BIRD];
      x.discard = [FOX, MOUSE];
      x.pond = [SETTLERS];
    });
    s.answer('deck');
    expect([hand(s), s.state.pond]).toEqual([[BIRD], []]);
    expect([...s.state.deck].sort()).toEqual([FOX, MOUSE, SETTLERS].sort());
  });
  test('the back of a frog card tells it apart', () => {
    const s = from('daylight', (x) => {
      deal(x, 0, SETTLERS, FOX);
      x.deck = [...x.deck.filter((card) => !card.includes('-frog-')), AGITATORS];
    });
    const view = s.view(1);
    expect(view.seats[0]).toMatchObject({ handCount: 2, frogsInHand: 1 });
    expect(JSON.stringify(view)).not.toContain(SETTLERS);
    expect(JSON.stringify(view)).not.toContain(AGITATORS);
  });
});

describe('birdsong', () => {
  test('law 16.4.2.1: Rally brings a warrior to each Militant enclave', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'militant', 'c1');
      put(x, 0, 'militant', 'c2');
      put(x, 0, 'peaceful', 'c3');
    }).answer('rally');
    expect(['c1', 'c2', 'c3'].map((at) => warriors(s, at))).toEqual([1, 1, 0]);
    expect(s.state.turn.phase).toBe('daylight');
  });
  test('law 16.4.2.2: Reconcile draws a card for each ruler', () => {
    const s = from('birdsong', (x) => {
      for (const at of ['c1', 'c2', 'c4']) put(x, 0, 'militant', at);
      put(x, 0, 'warrior', 'c1');
      put(x, 1, 'warrior', 'c2');
    });
    expect(s.options()).toContain('rally');
    s.answer('reconcile:c1');
    expect(s.options()).not.toContain('rally');
    s.answer('reconcile:c2').answer('end');
    expect([tokens(s, 'c1'), tokens(s, 'c2'), tokens(s, 'c4')]).toEqual([
      ['peaceful'],
      ['peaceful'],
      ['militant'],
    ]);
    expect([hand(s)?.length, hand(s, 1)?.length]).toEqual([1, 1]);
  });
});

describe('daylight', () => {
  test('law 16.5.1: Settle moves in from several clearings, once each, then places an enclave', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c5', 2);
      put(x, 0, 'warrior', 'c9', 2);
    });
    s.answer('move:c5:c6', 1);
    // c5 has moved already, and only moves into c6 go on.
    expect(starting(s, 'move')).toEqual(['move:c9:c6']);
    s.answer('move:c9:c6', 1).answer('settle:c6');
    expect([warriors(s, 'c6'), tokens(s, 'c6')]).toEqual([2, ['peaceful']]);
    expect(s.decision().prompt).toContain('2 actions');
  });
  test('law 16.5.1: only where they rule and no enclave is', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c1');
      put(x, 0, 'warrior', 'c2');
      put(x, 0, 'militant', 'c2');
      put(x, 0, 'warrior', 'c3');
      put(x, 1, 'warrior', 'c3');
    });
    expect(starting(s, 'settle')).toEqual(['settle:c1']);
  });
  test('law 16.2.4: the river is a path, without the need for rule', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c7');
      put(x, 1, 'warrior', 'c7', 3);
      put(x, 1, 'warrior', 'c4', 3);
      put(x, 1, 'warrior', 'c6', 3);
    });
    expect(starting(s, 'move')).toEqual(['move:c7:c4', 'move:c7:c11']);
  });
  test('law 16.5.2: Provoke turns or places one, brings warriors and costs a random card', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'peaceful', 'c1');
      put(x, 0, 'militant', 'c3');
      put(x, 0, 'warrior', 'c12');
      deal(x, 0, FOX, MOUSE);
    });
    expect(starting(s, 'provoke').sort()).toEqual(
      ['c1', 'c11', 'c12', 'c2', 'c4', 'c7', 'c9'].map((at) => `provoke:${at}`),
    );
    s.answer('provoke:c1');
    expect([tokens(s, 'c1'), warriors(s, 'c1'), warriors(s, 'c3')]).toEqual([['militant'], 1, 1]);
    expect(hand(s)).toHaveLength(1);
    s.answer('provoke:c12');
    expect([tokens(s, 'c12'), warriors(s, 'c12'), warriors(s, 'c3')]).toEqual([['militant'], 2, 2]);
    expect(hand(s)).toHaveLength(0);
    expect(s.decision().prompt).toContain('one action');
  });
});

describe('evening', () => {
  test('law 16.6.1: they must battle once at each Militant enclave with enemies', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'militant', 'c1');
      put(x, 0, 'warrior', 'c1', 3);
      put(x, 1, 'warrior', 'c1', 3);
      put(x, 0, 'militant', 'c2');
      put(x, 0, 'warrior', 'c2');
      put(x, 1, 'warrior', 'c2');
      put(x, 0, 'warrior', 'c3');
      put(x, 1, 'warrior', 'c3');
      loadDice(x, 0, 0);
    });
    expect(s.options()).toEqual(['battle:c1:1', 'battle:c2:1']);
    s.answer('battle:c1:1');
    expect(s.options()).toEqual(['battle:c2:1']);
  });
  test('law 16.6.2: Integrate scores for the suit of the card, not for frogs', () => {
    const s = from('evening', (x) => {
      for (const at of ['c1', 'c6', 'c2']) put(x, 0, 'peaceful', at);
      put(x, 0, 'militant', 'c8');
      deal(x, 0, FOX, MOUSE, SETTLERS, BIRD);
    });
    expect(s.options()).toEqual([
      `integrate:fox:${FOX}`,
      `integrate:fox:${BIRD}`,
      `integrate:rabbit:${BIRD}`,
      'end',
    ]);
    expect(summaryOf(s)).toEqual({
      left: 8,
      peaceful: 3,
      militant: 1,
      draw: 2,
      points: { fox: 2, rabbit: 1, mouse: 0 },
    });
    s.answer(`integrate:fox:${FOX}`);
    expect(score(s)).toBe(2);
    expect(hand(s)).toHaveLength(5);
  });
  test.each([
    [1, 1],
    [2, 2],
    [3, 2],
    [4, 3],
    [7, 3],
    [8, 4],
  ])('law 16.6.3: with %i Peaceful enclaves they draw %i', (count, cards) => {
    const s = from('evening', (x) => {
      for (let i = 1; i <= count; i++) put(x, 0, 'peaceful', `c${i}`);
    });
    expect(hand(s)).toHaveLength(cards);
  });
});

describe('law 16.2.5: Fears Come to Pass', () => {
  const arrange = (x: GameState) => {
    for (const at of ['c6', 'c1', 'c2']) put(x, 0, 'peaceful', at);
    put(x, 1, 'warrior', 'c6', 3);
    put(x, 1, 'sawmill', 'c1');
  };
  test('after an attack at a Peaceful enclave, all with pieces of that enemy turn', () => {
    const s = fight(
      (x) => {
        arrange(x);
        loadDice(x, 0, 0);
        put(x, 0, 'warrior', 'c6');
      },
      1,
      0,
    );
    expect(['c6', 'c1', 'c2'].map((at) => tokens(s, at)?.[0])).toEqual(['militant', 'militant', 'peaceful']);
    expect([warriors(s, 'c6'), warriors(s, 'c1'), warriors(s, 'c2')]).toEqual([2, 1, 0]);
  });
  test('also if the enclave itself was removed', () => {
    const s = fight(
      (x) => {
        arrange(x);
        loadDice(x, 3, 0);
      },
      1,
      0,
    );
    expect([tokens(s, 'c6'), tokens(s, 'c1')]).toEqual([[], ['militant']]);
  });
  test('not when the Diaspora attacks, nor at a Militant enclave', () => {
    const own = fight(
      (x) => {
        arrange(x);
        put(x, 0, 'warrior', 'c6', 2);
        loadDice(x, 0, 0);
      },
      0,
      1,
    );
    expect(tokens(own, 'c1')).toEqual(['peaceful']);
    const militant = fight(
      (x) => {
        put(x, 0, 'militant', 'c6');
        put(x, 0, 'peaceful', 'c1');
        put(x, 1, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c1');
        loadDice(x, 1, 0);
      },
      1,
      0,
    );
    expect(tokens(militant, 'c1')).toEqual(['peaceful']);
  });
  test('when an enemy removes one outside battle', () => {
    const s = new Scene(
      ['diaspora', 'marquise'],
      withFrogs(arrange),
      (c) => removeAllEnemies(c, 1, ['c6']),
      autumnWorld,
    );
    expect([tokens(s, 'c6'), tokens(s, 'c1'), tokens(s, 'c2')]).toEqual([[], ['militant'], ['peaceful']]);
  });
  test('the attacker is told before', () => {
    const s = from('daylight', arrange, ['marquise'], 1);
    expect(option(s, 'battle:c6:0')?.consequences?.join(' ')).toContain('Their 2 Peaceful enclaves');
  });
});

describe('law 16.2.6: Negotiations', () => {
  const day = (arrange: Arrange, others: FactionId[] = ['council']) => from('daylight', arrange, others, 1);
  test('an enemy who rules turns one for free, once a turn', () => {
    const s = day((x) => {
      for (const at of ['c1', 'c2']) {
        put(x, 0, 'militant', at);
        put(x, 1, 'warrior', at);
      }
      put(x, 0, 'militant', 'c3');
      put(x, 0, 'warrior', 'c1', 2);
      deal(x, 1, FOX);
    });
    expect(starting(s, 'negotiate')).toEqual(['negotiate:c1', 'negotiate:c2']);
    s.answer('negotiate:c2');
    expect(tokens(s, 'c2')).toEqual(['peaceful']);
    expect(hand(s, 1)).toEqual([FOX]);
    expect(starting(s, 'negotiate')).toEqual([]);
  });
  test('whoever else rules there gets a card', () => {
    const s = day((x) => {
      put(x, 0, 'militant', 'c1');
      put(x, 0, 'warrior', 'c1', 2);
      put(x, 1, 'warrior', 'c1');
      deal(x, 1, FOX, MOUSE);
    });
    s.answer('negotiate:c1').answer('back');
    expect(tokens(s, 'c1')).toEqual(['militant']);
    s.answer('negotiate:c1').answer(`give:${MOUSE}`);
    expect([tokens(s, 'c1'), hand(s), hand(s, 1)]).toEqual([['peaceful'], [MOUSE], [FOX]]);
    expect(s.sentTo(null)).not.toContain(MOUSE);
  });
  test('a hireling that nobody controls gets no card, but its controller does', () => {
    const talks = (controller: Seat | null) =>
      day(
        (x) => {
          const h = hire(x, 'patrol', controller);
          put(x, h, 'warrior', 'c1', 3);
          put(x, 0, 'militant', 'c1');
          put(x, 1, 'warrior', 'c1');
          deal(x, 1, FOX);
        },
        ['eyrie'],
      ).answer('negotiate:c1');
    const free = talks(null);
    expect([tokens(free, 'c1'), hand(free, 1)]).toEqual([['peaceful'], [FOX]]);
    const paid = talks(0).answer(`give:${FOX}`);
    expect([tokens(paid, 'c1'), hand(paid), hand(paid, 1)]).toEqual([['peaceful'], [FOX], []]);
  });
  test('without a card to give it is not possible', () => {
    const s = day(
      (x) => {
        put(x, 0, 'militant', 'c1');
        put(x, 0, 'warrior', 'c1', 2);
        put(x, 1, 'warrior', 'c1');
      },
      ['marquise'],
    );
    expect(starting(s, 'negotiate')).toEqual([]);
    expect(reason(s, 'negotiate')).toContain('no card');
  });
});

describe('law 16.2.2: frog cards', () => {
  /** The Diaspora crafts it in its Birdsong. */
  const crafting = (card: CardId, arrange: Arrange, others?: FactionId[]) => {
    const s = from(
      'birdsong',
      (x) => {
        deal(x, 0, card);
        arrange(x);
      },
      others,
    );
    return s.answer(starting(s, `craft:${card}`)[0] ?? 'nothing to craft');
  };
  test('Settlers and Agitators force a move and a battle', () => {
    const s = crafting(SETTLERS, (x) => {
      put(x, 0, 'peaceful', 'c1');
      put(x, 0, 'warrior', 'c1', 2);
    });
    expect(s.asked).toEqual(['0 frogs.settlers']);
    s.answer('move:c1:c5', 2);
    expect([warriors(s, 'c5'), s.state.pond]).toEqual([2, [SETTLERS]]);
    const a = crafting(AGITATORS, (x) => {
      put(x, 0, 'peaceful', 'c1');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6');
      loadDice(x, 1, 0);
    });
    expect(a.options()).toEqual(['battle:c6:1']);
    a.answer('battle:c6:1');
    expect(warriors(a, 'c6', 1)).toBe(0);
  });
  test('Agitators from somebody else say that the Diaspora attacks', () => {
    const s = from(
      'daylight',
      (x) => {
        put(x, 0, 'peaceful', 'c1');
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6');
        put(x, 1, 'workshop', 'c1');
        deal(x, 1, AGITATORS);
      },
      ['marquise'],
      1,
    );
    s.answer(starting(s, `craft:${AGITATORS}`)[0] ?? 'nothing');
    expect(s.asked).toEqual(['1 frogs.agitators']);
    expect(s.decision().options.map((o) => [o.target, o.battle?.attacker])).toEqual([[1, 0]]);
  });
  test('Militias turn or place a Militant enclave anywhere', () => {
    const s = crafting(MILITIAS, (x) => put(x, 0, 'peaceful', 'c1'));
    expect(s.options()).toHaveLength(12);
    s.answer('militia:c1');
    expect(tokens(s, 'c1')).toEqual(['militant']);
  });
  test('Assimilationists: two cards, and no fears', () => {
    const s = from(
      'daylight',
      (x) => {
        for (const at of ['c1', 'c2']) put(x, 0, 'peaceful', at);
        put(x, 1, 'warrior', 'c1');
        put(x, 1, 'warrior', 'c2');
        put(x, 1, 'workshop', 'c1');
        put(x, 1, 'workshop', 'c6');
        deal(x, 1, ASSIMILATE);
      },
      ['marquise'],
      1,
    );
    const craft = starting(s, `craft:${ASSIMILATE}`)[0];
    // The Cats craft first in Daylight.
    s.answer(craft ?? 'nothing').answer('assimilate:c1');
    while (s.asked[0]?.endsWith('card.draw')) s.answer('deck');
    expect([tokens(s, 'c1'), tokens(s, 'c2')]).toEqual([[], ['peaceful']]);
    expect([hand(s)?.length, hand(s, 1)?.length]).toEqual([1, 1]);
  });
  test('Stewards craft the top of the Pond for free', () => {
    const s = crafting(STEWARDS, (x) => {
      put(x, 0, 'peaceful', 'c1');
      x.deck = x.deck.filter((card) => card !== ADVOCATES);
      x.pond = [ADVOCATES];
    });
    expect(s.state.seats[0]?.play).toEqual([ADVOCATES]);
    expect(s.state.pond).toEqual([STEWARDS]);
  });
  test('Advocates score for ruled Peaceful enclaves of one suit, then go', () => {
    const s = from('birdsong', (x) => {
      for (const at of ['c1', 'c6', 'c2', 'c8']) put(x, 0, 'peaceful', at);
      for (const at of ['c1', 'c6', 'c2']) put(x, 0, 'warrior', at);
      craftFor(x, 0, ADVOCATES);
    });
    expect(s.decision().options.map((o) => o.points)).toEqual([2, 1, 0]);
    s.answer('fox');
    expect([score(s), s.state.pond, s.state.seats[0]?.play]).toEqual([2, [ADVOCATES], []]);
  });
  test('Laborers craft once more in the Evening', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'peaceful', 'c1');
      x.turn.activated.push('enclave:c1:0');
      craftFor(x, 0, 'fox-laborers-frog-1');
      deal(x, 0, FOX, MOUSE);
    });
    const use = s.options().find((o) => o.includes('fox-laborers'));
    s.answer(use ?? 'nothing').answer(starting(s, `craft:${FOX}`)[0] ?? 'no craft');
    expect(s.state.seats[0]?.items.map((i) => i.item)).toEqual(['hammer']);
    // The one enclave is used up.
    expect(s.asked).not.toContain('0 frogs.fox-laborers');
  });
  test('Companions make a frog card anything, once', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'peaceful', 'c1');
      craftFor(x, 0, COMPANIONS);
      deal(x, 0, AMBUSH);
    });
    s.answer(`integrate:fox:${AMBUSH}`);
    expect([score(s), s.state.seats[0]?.play]).toEqual([1, []]);
    expect(s.state.pond).toContain(COMPANIONS);
    expect(s.state.pond).toContain(AMBUSH);
  });
  test('Frog Partisans hit once more in frog clearings, for all other cards', () => {
    const s = fight(
      (x) => {
        put(x, 0, 'militant', 'c6');
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6', 3);
        craftFor(x, 1, PARTISANS);
        deal(x, 1, FOX, SETTLERS);
        loadDice(x, 0, 0);
      },
      1,
      0,
    );
    while (
      s.asked[0] !== '1 battle.effects' &&
      s.asked[0] !== undefined &&
      !s.options().some((o) => o.includes('partisans'))
    )
      s.answer(s.options().at(-1) ?? '');
    s.answer(s.options().find((o) => o.includes('partisans')) ?? 'no partisans');
    while (s.state.pending.length > 0 && s.asked[0] !== '1 idle') s.answer(s.options().at(-1) ?? '');
    expect(hand(s, 1)).toEqual([SETTLERS]);
    expect(warriors(s, 'c6')).toBe(1);
  });
  test('the frog ambush works in any clearing with an enclave, and goes to the bottom of the Pond', () => {
    const s = fight(
      (x) => {
        put(x, 0, 'militant', 'c6');
        put(x, 0, 'warrior', 'c6', 2);
        put(x, 1, 'warrior', 'c6', 3);
        deal(x, 0, AMBUSH);
        x.pond = [SETTLERS];
        x.deck = x.deck.filter((card) => card !== SETTLERS);
        loadDice(x, 0, 0);
      },
      1,
      0,
    );
    s.answer(s.options().find((o) => o.includes(AMBUSH)) ?? 'no ambush');
    expect(s.state.pond).toEqual([AMBUSH, SETTLERS]);
    expect(warriors(s, 'c6', 1)).toBe(1);
  });
});

describe('law 16.2.2.1: Frog Dominance', () => {
  const active = (x: GameState, seat: Seat) => {
    craftFor(x, seat, DOMINANCE);
    const st = x.seats[seat];
    if (st) st.victory = { type: 'dominance', suit: 'frog', card: DOMINANCE };
  };
  const birdsong = (places: ClearingId[]) =>
    from(
      'birdsong',
      (x) => {
        active(x, 1);
        for (const at of places) {
          put(x, 0, 'peaceful', at);
          put(x, 1, 'warrior', at);
        }
      },
      ['marquise', 'eyrie'],
      1,
    );
  test('two ruled enclaves on the river win', () => {
    expect(birdsong(['c2', 'c4']).find('gameWon')).toHaveLength(1);
    expect(birdsong(['c2', 'c1']).find('gameWon')).toHaveLength(0);
  });
  test('law 16.2.2.1.1: their warriors defend the enclaves, after the Diaspora', () => {
    const s = fight(
      (x) => {
        active(x, 1);
        put(x, 0, 'militant', 'c6');
        put(x, 0, 'warrior', 'c6');
        put(x, 1, 'warrior', 'c6', 2);
        put(x, 2, 'warrior', 'c6', 3);
        loadDice(x, 2, 2);
      },
      2,
      0,
      'c6',
      ['marquise', 'eyrie'],
    );
    expect([0, 1, 2].map((seat) => warriors(s, 'c6', seat))).toEqual([0, 1, 1]);
    expect(tokens(s, 'c6')).toEqual(['militant']);
  });
});
