import type { CardId, CardInfo, CardSuit, CraftCost, Item } from '../core/types.ts';

/* How the decks write down their cards. */

export const slug = (name: string) =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/['!]|\p{M}/gu, '')
    .replace(/\W+/g, '-');

/** Every id ends in suit and copy, so that no id is part of another one: "root-tea-fox-1". */
const idOf = (name: string, suit: CardSuit, copy = 1): CardId => `${slug(name)}-${suit}-${copy}`;

const copies = <T>(n: number, make: (copy: number) => T) => Array.from({ length: n }, (_, i) => make(i + 1));

export const ambush = (suit: CardSuit, n: number): CardInfo[] =>
  copies(n, (copy) => ({
    id: idOf('Ambush', suit, copy),
    name: 'Ambush!',
    suit,
    kind: 'ambush',
    text: 'At start of battle, defender may play to deal two immediate hits, then discard. Cancel if attacker plays matching ambush.',
  }));

export const dominance = (suit: CardSuit, goal: string): CardInfo => ({
  id: idOf('Dominance', suit),
  name: 'Dominance',
  suit,
  kind: 'dominance',
  text: `You win the game if you rule ${goal} at the start of your Birdsong.`,
});

/** Item cards have no text. */
export const item = (
  suit: CardSuit,
  name: string,
  cost: CraftCost,
  gives: Item,
  points: number,
): CardInfo => ({
  id: idOf(name, suit),
  name,
  suit,
  kind: 'item',
  text: '',
  cost,
  item: gives,
  points,
});

export const effect = (
  suit: CardSuit,
  name: string,
  n: number,
  cost: CraftCost,
  text: string,
  lasting = true,
): CardInfo[] =>
  copies(n, (copy) => ({
    id: idOf(name, suit, copy),
    name,
    suit,
    kind: 'effect',
    text,
    cost,
    effect: slug(name),
    lasting,
  }));
