import { describe, expect, test } from 'vitest';
import { seedRng } from '../../src/core/rng.ts';
import type { Phase } from '../../src/index.ts';
import { warriorsAt } from '../../src/kit.ts';
import { revealsNothing } from '../../src/view.ts';
import { craftFor, deal, equip, loadDice, put, type Scene } from '../scene.ts';
import {
  allied,
  at,
  dominant,
  effectsOffered,
  items,
  playing,
  removed,
  scores,
  setScore,
  stackDeck,
} from './table.ts';

const now = (s: Scene): [number, Phase] => [s.state.turn.seat, s.state.turn.phase];
/** Who is sent this card's name: seats, and null for a spectator. */
const told = (s: Scene, card: string) =>
  [...s.state.seats.keys(), null].filter((viewer) => s.sentTo(viewer).includes(card));

describe('Better Burrow Bank', () => {
  const BANK = 'better-burrow-bank-rabbit-1';
  const USE = `use:${BANK}:use`;
  const table = (...deck: string[]) =>
    playing(['cats', 'birds', 'mice'], (x) => {
      craftFor(x, 0, BANK);
      stackDeck(x, ...deck);
    });

  test('you draw first, and choose the enemy knowing your card', () => {
    const s = table('anvil-fox-1', 'root-tea-mouse-1', 'bake-sale-rabbit-1');
    expect(s.asked).toEqual(['0 turn.effect']);
    s.answer(USE);
    expect([s.state.hands, told(s, 'anvil-fox-1')]).toEqual([[['anvil-fox-1'], [], []], [0]]);
    expect(s.asked).toEqual([`0 better-burrow-bank`]);
    expect(s.decision().options.map((o) => o.target)).toEqual([1, 2]);
    s.answer('2');
    expect(s.state.hands).toEqual([['anvil-fox-1'], [], ['root-tea-mouse-1']]);
    expect(told(s, 'root-tea-mouse-1')).toEqual([2]);
    expect(now(s)).toEqual([0, 'daylight']);
  });
  test('it is a choice, and only at the start of Birdsong', () => {
    const s = playing(['mice', 'cats'], (x) => craftFor(x, 0, BANK)).answer('continue');
    expect(s.asked).toEqual(['0 mice.birdsong']);
    expect(effectsOffered(s)).toEqual([]);
    expect(s.state.hands).toEqual([[], []]);
  });
  test('against a single enemy there is nothing to choose', () => {
    const s = playing(['cats', 'birds'], (x) => {
      craftFor(x, 0, BANK);
      stackDeck(x, 'anvil-fox-1', 'root-tea-mouse-1');
    }).answer(USE);
    expect(s.state.hands).toEqual([['anvil-fox-1'], ['root-tea-mouse-1']]);
  });
  test('law 21.8: a partner in a coalition is no enemy', () => {
    const s = playing(['cats', 'birds', 'mice', 'rogue'], (x) => {
      allied(x, 3, 0);
      craftFor(x, 0, BANK);
    }).answer(USE);
    expect(s.decision().options.map((o) => o.target)).toEqual([1, 2]);
  });
  test('law 2.1: the discard pile becomes the deck between the two draws', () => {
    const s = playing(['cats', 'birds'], (x) => {
      craftFor(x, 0, BANK);
      stackDeck(x, 'anvil-fox-1');
      x.discard = ['root-tea-mouse-1'];
    }).answer(USE);
    expect(s.order('cardMoved', 'deckShuffled')).toEqual(['cardMoved', 'deckShuffled', 'cardMoved']);
    expect(s.state.hands).toEqual([['anvil-fox-1'], ['root-tea-mouse-1']]);
  });
  test('law 1.5.4: with one card left you draw it, and nobody else can', () => {
    const s = table('anvil-fox-1').answer(USE);
    expect(s.state.hands).toEqual([['anvil-fox-1'], [], []]);
    expect(s.asked).toEqual(['0 cats.action']);
  });
  test('with no cards at all it cannot be used', () => {
    expect(table().asked).toEqual(['0 cats.action']);
  });
});

describe('Stand and Deliver!', () => {
  const CARD = 'stand-and-deliver-fox-1';
  const table = (arrange: Parameters<typeof playing>[1] = () => {}) =>
    playing(['cats', 'birds', 'mice', 'rogue'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 1, 'anvil-fox-1', 'root-tea-mouse-1', 'bake-sale-rabbit-1');
      deal(x, 3, 'root-tea-fox-1');
      arrange(x);
    });

  test('you take one card, which only the two of you see, and the enemy scores', () => {
    const s = table().answer(`use:${CARD}:1`);
    const [card] = s.state.hands[0] ?? [];
    expect(s.state.hands.map((h) => h.length)).toEqual([1, 2, 0, 1]);
    expect(told(s, card as string)).toEqual([0, 1]);
    expect(scores(s)).toEqual([0, 1, 0, 0]);
    expect(now(s)).toEqual([0, 'daylight']); // once per turn
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
  });
  test('law 21.22: any card may be the one', () => {
    const taken = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
      (seed) =>
        table((x) => {
          x.rng = seedRng([seed, 2, 3, 4]);
        }).answer(`use:${CARD}:1`).state.hands[0]?.[0],
    );
    expect(new Set(taken).size).toBe(3);
  });
  test('nothing can be taken from an empty hand, or from a partner', () => {
    expect(effectsOffered(table())).toEqual([`use:${CARD}:1`, `use:${CARD}:3`]);
    expect(effectsOffered(table((x) => allied(x, 3, 0)))).toEqual([`use:${CARD}:1`]);
  });
  test('law 3.1: the point may win the enemy the game', () => {
    const s = table((x) => setScore(x, 1, 29)).answer(`use:${CARD}:1`);
    expect(s.state.winners).toEqual([1]);
  });
  test('law 3.3.1: an enemy with a dominance card can be robbed, and scores nothing', () => {
    const s = table((x) => dominant(x, 1)).answer(`use:${CARD}:1`);
    expect(s.state.hands[0]).toHaveLength(1);
    expect(scores(s)).toEqual([0, 0, 0, 0]);
  });
});

describe('Royal Claim', () => {
  const CARD = 'royal-claim-bird-1';
  const USE = `use:${CARD}:use`;
  const table = (arrange: Parameters<typeof playing>[1] = () => {}) =>
    playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      for (const clearing of ['c1', 'c5', 'c9']) put(x, 0, 'warrior', clearing);
      put(x, 1, 'warrior', 'c9'); // a tie
      put(x, 0, 'sympathy', 'c2'); // no rule
      arrange(x);
    });
  test('at any time in Birdsong, discard it for a point per clearing you rule', () => {
    const s = table();
    expect(s.asked).toEqual(['0 mice.birdsong']); // in the faction's own menu
    expect(s.decision().options.find((o) => o.id === USE)?.label).toBe('Royal Claim: Score 2 points');
    s.answer(USE);
    expect(scores(s)).toEqual([2, 0]);
    expect(s.state).toMatchObject({ discard: [CARD], seats: [{ play: [] }, {}] });
    expect(effectsOffered(s)).toEqual([]);
    expect(now(s)).toEqual([0, 'birdsong']);
  });
  test('it is gone from the menu in Daylight, and back next turn', () => {
    const s = table().answer('done');
    expect([now(s), effectsOffered(s)]).toEqual([[0, 'daylight'], []]);
    s.answer('done').answer('end');
    expect([now(s), effectsOffered(s)]).toEqual([[0, 'birdsong'], [USE]]);
  });
  test('law 3.1: it can win the game at once', () => {
    const s = table((x) => setScore(x, 0, 28)).answer(USE);
    expect(s.state.winners).toEqual([0]);
  });
  test('it is not offered when it cannot score', () => {
    const none = table((x) => {
      for (const c of Object.values(x.board)) c.warriors = {};
    });
    for (const s of [none, table((x) => dominant(x, 0))]) expect(effectsOffered(s)).toEqual([]);
  });
});

test('law 3.3.1.1: a dominance win at the start of Birdsong comes before any card is used', () => {
  const start = (...held: string[]) =>
    playing(['cats', 'birds', 'mice'], (x) => {
      dominant(x, 0);
      for (const clearing of held) put(x, 0, 'warrior', clearing);
      craftFor(x, 0, 'better-burrow-bank-rabbit-1', 'stand-and-deliver-fox-1');
      setScore(x, 1, 29);
      deal(x, 1, 'anvil-fox-1');
    });
  const won = start('c1', 'c6', 'c8');
  expect(won.state.winners).toEqual([0]);
  expect(won.find('cardMoved')).toEqual([]);
  expect(start('c1', 'c6').asked).toEqual(['0 turn.effect']);
});

describe('Command Warren', () => {
  const CARD = 'command-warren-rabbit-1';
  const table = (arrange: Parameters<typeof playing>[1] = () => {}) =>
    playing(['cats', 'mice'], (x) => {
      loadDice(x, 0, 0);
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c6', 2);
      put(x, 1, 'sympathy', 'c1');
      arrange(x);
    });
  test('a battle before anything else in Daylight, which costs no action', () => {
    const s = table((x) => deal(x, 1, 'ambush-fox-1'));
    expect([now(s), s.asked]).toEqual([[0, 'daylight'], ['0 turn.effect']]);
    expect(s.options()).toEqual([`use:${CARD}:battle:c6:1`, 'continue']);
    s.answer(`use:${CARD}:battle:c6:1`);
    expect(s.asked).toEqual(['1 battle.ambush']);
    s.answer('ambush:ambush-fox-1');
    expect(removed(s)).toEqual([['2 0.warrior c6']]);
    expect(s.asked).toEqual(['0 cats.action']);
    s.answer('recruit').answer('recruit').answer('recruit');
    expect(s.options()).toEqual(['end']);
  });
  test('once Daylight has gone on, it is too late', () => {
    const s = table().answer('continue');
    expect(effectsOffered(s)).toEqual([]);
  });
  test('without anyone to fight, nobody is asked', () => {
    const s = table((x) => {
      const c6 = x.board.c6;
      if (c6) c6.warriors = { 0: 3 };
    });
    expect(s.asked).toEqual(['0 cats.action']);
  });
  test('law 9.5.2: the sword is the price of another action, so a pawn needs none here', () => {
    const s = playing(['rogue', 'cats'], (x) => {
      loadDice(x, 0, 0);
      craftFor(x, 0, CARD);
      put(x, 0, 'pawn', 'c6');
      equip(x, 0, 'tea');
      put(x, 1, 'warrior', 'c6');
    });
    s.answer('stay').answer(`use:${CARD}:battle:c6:1`);
    expect(s.find('diceRolled')).toHaveLength(1);
    expect(items(s, 0)).toMatchObject([{ exhausted: false }]);
  });
});

describe('Codebreakers', () => {
  const CARD = 'codebreakers-mouse-1';
  const table = (arrange: Parameters<typeof playing>[1] = () => {}) =>
    playing(['cats', 'birds', 'mice', 'rogue'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'bake-sale-rabbit-1');
      deal(x, 1, 'anvil-fox-1', 'root-tea-mouse-1');
      deal(x, 3, 'root-tea-fox-1');
      arrange(x);
    });
  test('law 21.29: once in Daylight, you alone see another player’s hand', () => {
    const s = table().answer('recruit').answer(`use:${CARD}:1`);
    for (const card of ['anvil-fox-1', 'root-tea-mouse-1']) expect(told(s, card)).toEqual([0, 1]);
    expect(told(s, 'root-tea-fox-1')).toEqual([3]);
    expect(s.state.hands[1]).toHaveLength(2);
    expect(effectsOffered(s)).toEqual([]);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    // The table still learns that it happened, and how many cards there were.
    expect(s.sentTo(null)).toContain('"handShown"');
    s.answer('end');
    expect(told(s, 'anvil-fox-1')).toEqual([1]);
  });
  test('"another player" may be a partner, but there is nothing to see in an empty hand', () => {
    const s = table((x) => allied(x, 3, 0));
    expect(effectsOffered(s)).toEqual([`use:${CARD}:1`, `use:${CARD}:3`]);
  });
});

describe('Tax Collector', () => {
  const CARD = 'tax-collector-fox-1';
  const table = (arrange: Parameters<typeof playing>[1] = () => {}) =>
    playing(['cats', 'mice'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 0, 'warrior', 'c1');
      put(x, 1, 'warrior', 'c9');
      stackDeck(x, 'anvil-fox-1', 'root-tea-mouse-1');
      arrange(x);
    });
  test('once in Daylight, one of your own warriors pays for a card, and nobody scores', () => {
    const s = table();
    expect(effectsOffered(s)).toEqual([`use:${CARD}:c1`, `use:${CARD}:c6`]);
    s.answer(`use:${CARD}:c6`);
    expect(s.find('piecesRemoved')).toMatchObject([
      { cause: 'cost', pieces: [{ seat: 0, by: 0, at: 'c6', count: 1 }] },
    ]);
    expect(s.state.seats[0]?.supply.warrior).toBe(14);
    expect(s.state.hands[0]).toEqual(['anvil-fox-1']);
    expect(scores(s)).toEqual([0, 0]);
    expect(effectsOffered(s)).toEqual([]);
  });
  test('law 6.2.3 and 1.4.2: Field Hospitals come after the draw, and may use the new card', () => {
    const s = table((x) => put(x, 0, 'keep', 'c3')).answer(`use:${CARD}:c6`);
    expect(s.asked).toEqual(['0 cats.hospitals']);
    s.answer('heal:anvil-fox-1');
    expect([warriorsAt(s.g, 'c6', 0), warriorsAt(s.g, 'c3', 0)]).toEqual([1, 1]);
    expect(s.asked).toEqual(['0 cats.action']);
  });
  test('law 1.5.4: with no cards left, the warrior can still go', () => {
    const s = table((x) => stackDeck(x)).answer(`use:${CARD}:c1`);
    expect(warriorsAt(s.g, 'c1', 0)).toBe(0);
    expect(s.state.hands[0]).toEqual([]);
  });
  test('law 9.2.2: a pawn is not a warrior, and an ally’s warriors are not your faction’s', () => {
    const s = playing(['rogue', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'pawn', 'c6');
      put(x, 1, 'warrior', 'c6');
      (x.seats[0] as { own: unknown }).own = { relations: { 1: 'ally' } };
    }).answer('stay');
    expect(s.asked).toEqual(['0 rogue.action']);
    expect(effectsOffered(s)).toEqual([]);
  });
});

describe('Cobbler', () => {
  const CARD = 'cobbler-rabbit-1';
  test('one move before anything else in Evening, with everything a move sets off', () => {
    const s = playing(['cats', 'mice'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c1', 3);
      put(x, 1, 'sympathy', 'c5');
      deal(x, 0, 'root-tea-mouse-1');
    }).answer('end');
    expect([now(s), s.asked]).toEqual([[0, 'evening'], ['0 turn.effect']]);
    expect(s.decision().options[0]).toMatchObject({
      label: 'Cobbler: Move',
      from: at('c1'),
      param: { type: 'count', min: 1, max: 3 },
    });
    s.answer(`use:${CARD}:move:c1:c5`, 2);
    expect(warriorsAt(s.g, 'c5', 0)).toBe(2);
    expect(s.asked).toEqual(['0 mice.outrage']);
    s.answer('give:root-tea-mouse-1');
    // Only now the faction's own Evening, with its draw. And there is no second move.
    expect(s.state.hands[0]).toHaveLength(1);
    expect(now(s)).toEqual([1, 'birdsong']);
  });
  test('law 1.4.1: declined at the start, it is gone, even if Evening goes on', () => {
    const s = playing(['cats', 'mice'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c1');
      deal(
        x,
        0,
        ...['anvil-fox-1', 'root-tea-fox-1', 'root-tea-mouse-1', 'bake-sale-rabbit-1', 'sword-mouse-1'],
      );
    });
    s.answer('end').answer('continue');
    expect(s.asked).toEqual(['0 hand.discard']);
    s.answer('discard', ['anvil-fox-1']);
    expect(now(s)).toEqual([1, 'birdsong']);
  });
  test('law 4.2.1: you must rule one end of it', () => {
    const s = playing(['cats', 'birds'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c1');
      for (const clearing of ['c1', 'c2', 'c4']) put(x, 1, 'warrior', clearing, 2);
      put(x, 1, 'warrior', 'c5');
      put(x, 0, 'warrior', 'c9');
    }).answer('end');
    expect(effectsOffered(s)).toEqual([
      `use:${CARD}:move:c9:c5`,
      `use:${CARD}:move:c9:c6`,
      `use:${CARD}:move:c9:c10`,
    ]);
  });
  test('law 9.2.9.3.2: a pawn moves without a boot, except into a hostile clearing', () => {
    const start = (...gear: string[]) =>
      playing(['rogue', 'cats'], (x) => {
        craftFor(x, 0, CARD);
        put(x, 0, 'pawn', 'c1');
        equip(x, 0, ...gear);
        put(x, 1, 'warrior', 'c5');
        (x.seats[0] as { own: unknown }).own = { relations: { 1: 'hostile' } };
      })
        .answer('stay')
        .answer('end');
    expect(effectsOffered(start())).toEqual([`use:${CARD}:move:c2`, `use:${CARD}:move:c4`]);
    const s = start('boot').answer(`use:${CARD}:move:c5`);
    expect(s.state.pawns[0]).toEqual(at('c5'));
    expect(items(s, 0)).toMatchObject([{ item: 'boot', exhausted: true }]);
  });
});

test('law 4.1.4: two players may have the same effect, each in their own turn', () => {
  const s = playing(['cats', 'mice'], (x) => {
    for (const seat of [0, 1]) {
      craftFor(x, seat, `tax-collector-fox-${seat + 1}`);
      put(x, seat, 'warrior', 'c6', 2);
    }
  });
  expect(effectsOffered(s)).toEqual(['use:tax-collector-fox-1:c6']);
  s.answer('use:tax-collector-fox-1:c6').answer('end').answer('done');
  expect([now(s), effectsOffered(s)]).toEqual([[1, 'daylight'], ['use:tax-collector-fox-2:c6']]);
  s.answer('use:tax-collector-fox-2:c6');
  expect(removed(s)).toEqual([['1 0.warrior c6'], ['1 1.warrior c6']]);
});
