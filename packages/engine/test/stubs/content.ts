import { addContent } from '../../src/content/index.ts';
import type { CardInfo, CardSuit, CraftCost, Item, MapInfo, Suit } from '../../src/index.ts';

/*
 * A small map with everything the rules ask about: slots, ruins, forests and opposite corners.
 *
 *   a1 -- b1 -- c1
 *   | \   |   / |
 *   |   \ | /   |      a, b and c are columns. Forests lie in the triangles around b2.
 *   a2 -- b2 -- c2
 *   |   / | \   |
 *   a3 -- b3 -- c3
 */
const suits: Record<string, Suit> = {
  a1: 'fox',
  b1: 'rabbit',
  c1: 'mouse',
  a2: 'mouse',
  b2: 'fox',
  c2: 'rabbit',
  a3: 'rabbit',
  b3: 'mouse',
  c3: 'fox',
};
export const stubMap: MapInfo = {
  id: 'stub',
  name: 'Stub',
  clearings: Object.entries(suits).map(([id, suit], i) => ({
    id,
    suit,
    x: (i % 3) * 100,
    y: Math.floor(i / 3) * 100,
    slots: id === 'b2' ? 3 : 2,
    ruin: id === 'b2' || id === 'b1' || id === 'a2',
  })),
  paths: [
    ['a1', 'b1'],
    ['b1', 'c1'],
    ['a1', 'a2'],
    ['a1', 'b2'],
    ['b1', 'b2'],
    ['c1', 'b2'],
    ['c1', 'c2'],
    ['a2', 'b2'],
    ['b2', 'c2'],
    ['a2', 'a3'],
    ['b2', 'a3'],
    ['b2', 'b3'],
    ['b2', 'c3'],
    ['c2', 'c3'],
    ['a3', 'b3'],
    ['b3', 'c3'],
  ],
  rivers: [],
  forests: [
    { id: 'north', x: 80, y: 40, clearings: ['a1', 'b1', 'b2'] },
    { id: 'north-east', x: 120, y: 40, clearings: ['b1', 'c1', 'b2'] },
    { id: 'west', x: 40, y: 80, clearings: ['a1', 'a2', 'b2'] },
    { id: 'south', x: 120, y: 160, clearings: ['b2', 'b3', 'c3'] },
  ],
  inner: ['b2'],
  opposites: [
    ['a1', 'c3'],
    ['c1', 'a3'],
  ],
};

const text = '';
const effect = (name: string, suit: CardSuit, cost: CraftCost, lasting: boolean): CardInfo => ({
  id: name,
  name,
  suit,
  text,
  kind: 'effect',
  effect: name.replace(/-\d$/, ''),
  cost,
  lasting,
});
const item = (it: Item, n: number, suit: CardSuit, cost: CraftCost, points: number): CardInfo => ({
  id: `make-${it}-${n}`,
  name: `Make ${it}`,
  suit,
  text,
  kind: 'item',
  item: it,
  cost,
  points,
});

export const stubCards: CardInfo[] = [
  ...(['fox', 'rabbit', 'mouse', 'bird', 'bird'] as const).map(
    (suit, i): CardInfo => ({
      id: `ambush-${suit}-${i}`,
      name: `Ambush ${suit}`,
      suit,
      text,
      kind: 'ambush',
    }),
  ),
  ...(['fox', 'rabbit', 'mouse', 'bird'] as const).map(
    (suit): CardInfo => ({
      id: `dominance-${suit}`,
      name: `Dominance ${suit}`,
      suit,
      text,
      kind: 'dominance',
    }),
  ),
  effect('sappers-1', 'bird', ['mouse'], true),
  effect('sappers-2', 'bird', ['mouse'], true),
  effect('armorers-1', 'bird', ['fox'], true),
  effect('brutal-1', 'bird', ['fox'], true),
  effect('warm-up-1', 'mouse', ['any'], true),
  effect('scouts-1', 'mouse', ['mouse'], true),
  effect('bank-1', 'rabbit', ['rabbit'], true),
  effect('robbery-1', 'fox', ['any'], true),
  effect('spies-1', 'mouse', ['mouse'], true),
  effect('shoes-1', 'rabbit', ['any', 'any'], true),
  effect('claim-1', 'bird', ['any', 'any', 'any'], true),
  effect('tax-1', 'fox', ['rabbit'], true),
  effect('favor-fox-1', 'fox', ['fox', 'any'], false),
  effect('favor-mouse-1', 'mouse', ['mouse', 'any'], false),
  item('boot', 1, 'rabbit', ['rabbit'], 1),
  item('boot', 2, 'fox', ['any'], 1),
  item('sword', 1, 'fox', ['fox'], 2),
  item('sword', 2, 'mouse', ['any'], 1),
  item('tea', 1, 'mouse', ['mouse'], 2),
  item('tea', 2, 'rabbit', ['any'], 2),
  item('tea', 3, 'fox', ['any'], 2),
  item('coins', 1, 'rabbit', ['rabbit', 'any'], 3),
  item('hammer', 1, 'fox', ['any'], 2),
  item('bag', 1, 'mouse', ['mouse'], 1),
];

addContent(stubMap, { id: 'stub', cards: stubCards });
