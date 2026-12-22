import type { CardId, CardInfo, CardSuit, CraftCost, Item } from '../core/types.ts';

/*
 * The base deck. Names and text are the official ones, from https://github.com/LederCards/cards, with typos fixed
 * and "bunny" written as "rabbit". Costs, items, points and numbers of copies, which that source leaves out, are
 * transcribed from haunt-roll-fail (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License), root/cards.scala.
 * docs/check lists the same values for comparing with a physical copy, and a test keeps the two in step.
 */

const slug = (name: string) => name.toLowerCase().replace(/['!]/g, '').replace(/\W+/g, '-');

/** Every id ends in suit and copy, so that no id is part of another one: "root-tea-fox-1". */
const idOf = (name: string, suit: CardSuit, copy = 1): CardId => `${slug(name)}-${suit}-${copy}`;

const copies = <T>(n: number, make: (copy: number) => T) => Array.from({ length: n }, (_, i) => make(i + 1));

const ambush = (suit: CardSuit, n: number): CardInfo[] =>
  copies(n, (copy) => ({
    id: idOf('Ambush', suit, copy),
    name: 'Ambush!',
    suit,
    kind: 'ambush',
    text: 'At start of battle, defender may play to deal two immediate hits, then discard. Cancel if attacker plays matching ambush.',
  }));

const dominance = (suit: CardSuit, goal: string): CardInfo => ({
  id: idOf('Dominance', suit),
  name: 'Dominance',
  suit,
  kind: 'dominance',
  text: `You win the game if you rule ${goal} at the start of your Birdsong.`,
});

/** Item cards have no text. */
const item = (suit: CardSuit, name: string, cost: CraftCost, gives: Item, points: number): CardInfo => ({
  id: idOf(name, suit),
  name,
  suit,
  kind: 'item',
  text: '',
  cost,
  item: gives,
  points,
});

const effect = (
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

export const baseDeck: CardInfo[] = [
  ...ambush('bird', 2),
  dominance('bird', 'two opposite corners'),
  item('bird', 'Birdy Bindle', ['mouse'], 'bag', 1),
  item('bird', 'Woodland Runners', ['rabbit'], 'boot', 1),
  item('bird', 'Arms Trader', ['fox', 'fox'], 'sword', 2),
  item('bird', 'Crossbow', ['fox'], 'crossbow', 1),
  ...effect('bird', 'Armorers', 2, ['fox'], 'In battle, may discard this to ignore all rolled hits taken.'),
  ...effect('bird', 'Sappers', 2, ['mouse'], 'In battle as defender, may discard this to deal an extra hit.'),
  ...effect(
    'bird',
    'Brutal Tactics',
    2,
    ['fox', 'fox'],
    'In battle as attacker, may deal an extra hit, but defender scores one point.',
  ),
  ...effect(
    'bird',
    'Royal Claim',
    1,
    ['any', 'any', 'any', 'any'],
    'In Birdsong, may discard this to score one point per clearing you rule.',
  ),

  ...ambush('fox', 1),
  dominance('fox', 'three fox clearings'),
  item('fox', 'Gently Used Knapsack', ['mouse'], 'bag', 1),
  item('fox', 'Root Tea', ['mouse'], 'tea', 2),
  item('fox', 'Travel Gear', ['rabbit'], 'boot', 1),
  item('fox', 'Protection Racket', ['rabbit', 'rabbit'], 'coins', 3),
  item('fox', 'Foxfolk Steel', ['fox', 'fox'], 'sword', 2),
  item('fox', 'Anvil', ['fox'], 'hammer', 2),
  ...effect(
    'fox',
    'Stand and Deliver!',
    2,
    ['mouse', 'mouse', 'mouse'],
    'Once in Birdsong, you may take a random card from an enemy. If you do, they score one point.',
  ),
  ...effect(
    'fox',
    'Tax Collector',
    3,
    ['fox', 'rabbit', 'mouse'],
    'Once in Daylight, you may remove a warrior of your faction from a clearing on the map to draw one card.',
  ),
  ...effect(
    'fox',
    'Favor of the Foxes',
    1,
    ['fox', 'fox', 'fox'],
    'Remove all enemy pieces in fox clearings, then discard.',
    false,
  ),

  ...ambush('rabbit', 1),
  dominance('rabbit', 'three rabbit clearings'),
  item('rabbit', "Smuggler's Trail", ['mouse'], 'bag', 1),
  item('rabbit', 'Root Tea', ['mouse'], 'tea', 2),
  item('rabbit', 'A Visit to Friends', ['rabbit'], 'boot', 1),
  item('rabbit', 'Bake Sale', ['rabbit', 'rabbit'], 'coins', 3),
  ...effect(
    'rabbit',
    'Command Warren',
    2,
    ['rabbit', 'rabbit'],
    'At start of Daylight, may initiate a battle.',
  ),
  ...effect(
    'rabbit',
    'Better Burrow Bank',
    2,
    ['rabbit', 'rabbit'],
    'At start of Birdsong, you may draw one card. If you do, choose an enemy to draw one card.',
  ),
  ...effect('rabbit', 'Cobbler', 2, ['rabbit', 'rabbit'], 'At start of Evening, may take a move.'),
  ...effect(
    'rabbit',
    'Favor of the Rabbits',
    1,
    ['rabbit', 'rabbit', 'rabbit'],
    'Remove all enemy pieces in rabbit clearings, then discard.',
    false,
  ),

  ...ambush('mouse', 1),
  dominance('mouse', 'three mouse clearings'),
  item('mouse', 'Mouse-in-a-Sack', ['mouse'], 'bag', 1),
  item('mouse', 'Root Tea', ['mouse'], 'tea', 2),
  item('mouse', 'Travel Gear', ['rabbit'], 'boot', 1),
  item('mouse', 'Investments', ['rabbit', 'rabbit'], 'coins', 3),
  item('mouse', 'Sword', ['fox', 'fox'], 'sword', 2),
  item('mouse', 'Crossbow', ['fox'], 'crossbow', 1),
  ...effect(
    'mouse',
    'Scouting Party',
    2,
    ['mouse', 'mouse'],
    'As attacker in battle, you are not affected by ambush cards.',
  ),
  ...effect('mouse', 'Codebreakers', 2, ['mouse'], "Once in Daylight, may look at another player's hand."),
  ...effect(
    'mouse',
    'Favor of the Mice',
    1,
    ['mouse', 'mouse', 'mouse'],
    'Remove all enemy pieces in mouse clearings, then discard.',
    false,
  ),
];

/** Law 5.1.5: what can be crafted in one game. The torch exists only as a starting item. */
export const itemSupply: Partial<Record<Item, number>> = {
  boot: 2,
  bag: 2,
  crossbow: 1,
  hammer: 1,
  sword: 2,
  tea: 2,
  coins: 2,
};
