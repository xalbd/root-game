import { describe, expect, test } from 'vitest';
import { type GameState, getMap } from '../../src/index.ts';
import { buildingsAt, clearingsOf, piecesAt, suitsOf, tokensAt, warriorsAt } from '../../src/kit.ts';
import { deal, equip, pull, put, type Scene } from '../scene.ts';
import { allied, craft, items, removed, scene, scores, setScore } from './table.ts';

const FOXES = 'favor-of-the-foxes-fox-1';

/** Birds (0) hold three fox clearings. Everybody else has something there, and in the mouse clearing c5. */
const table = (arrange: (s: GameState) => void = () => {}) =>
  scene(
    ['birds', 'cats', 'mice', 'rogue'],
    (x) => {
      for (const at of ['c1', 'c8', 'c10']) put(x, 0, 'roost', at);
      put(x, 1, 'workshop', 'c6');
      put(x, 1, 'warrior', 'c6', 2);
      put(x, 1, 'keep', 'c5');
      put(x, 1, 'warrior', 'c5');
      put(x, 2, 'base', 'c6');
      put(x, 2, 'sympathy', 'c6');
      put(x, 2, 'sympathy', 'c10');
      put(x, 2, 'warrior', 'c10', 3);
      put(x, 3, 'pawn', 'c10');
      equip(x, 3, 'sword', 'boot', 'tea', 'torch');
      x.seats[2]?.piles.supporters?.push(...pull(x, ['anvil-fox-1', 'root-tea-mouse-1']));
      deal(x, 0, FOXES, 'foxfolk-steel-fox-1');
      deal(x, 1, 'travel-gear-fox-1');
      arrange(x);
    },
    craft(FOXES),
  );
/** Resolve everything, always taking the first option. */
function finish(s: Scene) {
  while (!s.asked[0]?.endsWith('idle')) {
    const o = s.decision().options[0];
    if (!o) throw new Error('no options');
    s.answer(o.id, o.param?.type === 'subset' ? o.param.of.slice(0, o.param.size) : undefined);
  }
  return s;
}

describe('against several factions at once', () => {
  test('law 1.5.4: everything goes at the same moment, in every clearing of the suit and in no other', () => {
    const s = table();
    expect(removed(s)).toEqual([
      [
        '2 1.warrior c6',
        '1 1.workshop c6',
        '1 2.base c6',
        '1 2.sympathy c6',
        '3 2.warrior c10',
        '1 2.sympathy c10',
      ],
    ]);
    expect(s.find('piecesRemoved')[0]).toMatchObject({ cause: 'effect' });
    finish(s);
    expect(removed(s)).toHaveLength(1);
    // c5 is a mouse clearing, and gets the two that came back by Field Hospitals.
    expect([warriorsAt(s.g, 'c5', 1), tokensAt(s.g, 'c5', 1)]).toEqual([3, 1]);
    expect(['c1', 'c8', 'c10'].map((at) => buildingsAt(s.g, at, 0))).toEqual([1, 1, 1]);
  });
  test('law 3.2.1: one point for each building and token, before anything it sets off', () => {
    const s = table();
    expect(scores(s)).toEqual([4, 0, 0, 0]);
    expect(s.find('scored')).toHaveLength(1);
    expect(s.asked).toEqual(['0 triggers.order']);
  });
  test('law 1.1.3: whoever crafted it orders what follows, and all of it is resolved', () => {
    const s = table();
    const labels = s.decision().options.map((o) => o.label);
    expect(labels.toSorted()).toEqual([
      'Base c6',
      'Damage three items',
      'Hospitals for c6',
      'Outrage in c10',
      'Outrage in c6',
    ]);
    finish(s);
    // Outrage: one fox card, and for the other token a look at the hand and a card from the deck.
    expect(s.find('handShown')).toMatchObject([{ seat: 0, to: 2 }]);
    expect(s.state.discard).toContain('anvil-fox-1');
    expect(items(s, 3).filter((i) => i.damaged)).toHaveLength(3);
    expect(s.state.pawns[3]).toEqual({ at: 'clearing', clearing: 'c10' });
  });
  test('law 4.1.2: the card is discarded last', () => {
    const s = table();
    expect(s.state.seats[0]?.play).toEqual([FOXES]);
    finish(s);
    expect(s.state.seats[0]?.play).toEqual([]);
    expect(s.state.discard.at(-1)).toBe(FOXES);
  });
  test('law 3.1: if the points win the game, nothing that follows happens', () => {
    const s = table((x) => setScore(x, 0, 26));
    expect(s.state).toMatchObject({ winners: [0], pending: [], stack: [] });
    expect(s.find('gameWon')).toHaveLength(1);
    expect(s.find('handShown')).toEqual([]);
  });
});

describe('the pawn', () => {
  const alone = (pawn: string) =>
    scene(
      ['birds', 'rogue', 'cats'],
      (x) => {
        for (const at of ['c1', 'c8', 'c10']) put(x, 0, 'roost', at);
        put(x, 1, 'pawn', pawn);
        equip(x, 1, 'sword', 'tea');
        deal(x, 0, FOXES);
      },
      craft(FOXES),
    );
  test('law 9.2.2.1: it stays, but damages items even if nothing else was there', () => {
    const s = alone('c6');
    expect(removed(s)).toEqual([]);
    expect(items(s, 1).map((i) => i.damaged)).toEqual([true, true]);
    expect(s.state.pawns[1]).toEqual({ at: 'clearing', clearing: 'c6' });
    expect(s.state.discard).toEqual([FOXES]);
  });
  test('in a clearing of another suit it is safe', () => {
    expect(items(alone('c5'), 1).map((i) => i.damaged)).toEqual([false, false]);
  });
  test('law 21.8: partners in a coalition spare each other, whoever crafts', () => {
    const together = (crafter: 0 | 1) =>
      scene(
        ['cats', 'rogue', 'birds', 'mice'],
        (x) => {
          allied(x, 1, 0);
          for (const at of ['c1', 'c8', 'c10']) put(x, 0, 'workshop', at);
          put(x, 0, 'warrior', 'c6');
          put(x, 1, 'pawn', 'c6');
          equip(x, 1, 'hammer1', 'hammer2', 'hammer3', 'tea');
          put(x, 2, 'warrior', 'c6');
          put(x, 3, 'sympathy', 'c8');
          deal(x, crafter, FOXES);
        },
        craft(FOXES, crafter),
      );
    for (const crafter of [0, 1] as const) {
      const s = together(crafter);
      expect(removed(s)).toEqual([['1 2.warrior c6', '1 3.sympathy c8']]);
      expect(items(s, 1).some((i) => i.damaged)).toBe(false);
      // A partner without a score marker scores nothing.
      expect(scores(s)).toEqual([crafter === 0 ? 1 : 0, 0, 0, 0]);
    }
  });
  test('law 9.2.9.3: crafted with hammers, it makes enemies of those who lose warriors, but not buildings', () => {
    const s = scene(
      ['rogue', 'cats', 'birds'],
      (x) => {
        put(x, 0, 'pawn', 'c1');
        equip(x, 0, 'hammer1', 'hammer2', 'hammer3');
        put(x, 1, 'warrior', 'c8', 2);
        put(x, 2, 'roost', 'c10');
        deal(x, 0, FOXES);
      },
      craft(FOXES),
    );
    expect(s.state.seats[0]).toMatchObject({ score: 1, own: { relations: { 1: 'hostile' } } });
    expect(s.state.seats[0]?.own).not.toMatchObject({ relations: { 2: 'hostile' } });
  });
});

test.each([
  ['favor-of-the-foxes-fox-1', 'fox'],
  ['favor-of-the-mice-mouse-1', 'mouse'],
  ['favor-of-the-rabbits-rabbit-1', 'rabbit'],
] as const)('%s clears its own suit', (card, suit) => {
  const s = scene(
    ['cats', 'birds'],
    (x) => {
      for (const { id, suit: here } of getMap('autumn').clearings) {
        put(x, 1, 'warrior', id);
        if (here === suit) put(x, 0, 'workshop', id);
      }
      deal(x, 0, card);
    },
    craft(card),
  );
  const left = clearingsOf(s.g).filter((at) => piecesAt(s.g, at, 1).length > 0);
  expect(left).toEqual(clearingsOf(s.g).filter((at) => !suitsOf(s.g, at).includes(suit)));
  expect(left).toHaveLength(8);
  expect(s.state.seats[0]?.play).toEqual([]);
});
