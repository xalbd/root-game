import type { CardInfo } from '../core/types.ts';
import { baseDeck } from './baseDeck.ts';
import { effect } from './cards.ts';

/*
 * The Exiles and Partisans deck (Law 19.2). Its ambush, dominance and item cards are those of the base deck. Text and
 * costs are from Leder's pictures of the cards, https://github.com/LederCards/cards, with "bunny" written as "rabbit".
 * Numbers of copies are transcribed from haunt-roll-fail (MIT License), root/cards.scala.
 */

const partisans = (suit: 'fox' | 'rabbit' | 'mouse', name: string, plural: string) =>
  effect(
    suit,
    `${name} Partisans`,
    1,
    [suit],
    `In battle in ${suit} clearings, may deal one extra hit, then discard all your cards except ${plural}.`,
  );

export const exilesDeck: CardInfo[] = [
  ...baseDeck.filter((card) => card.kind !== 'effect'),

  ...effect('bird', 'Boat Builders', 1, ['any', 'any'], 'You treat rivers as paths.'),
  ...effect('bird', 'Corvid Planners', 1, ['any', 'any'], 'While moving, you ignore rule.'),
  ...effect(
    'bird',
    'Eyrie Émigré',
    1,
    ['fox', 'fox'],
    'At end of Birdsong, you must take a move, then you must battle in the destination clearing. Discard this if you did not take both actions.',
  ),
  ...effect(
    'bird',
    'Saboteurs',
    3,
    ['any'],
    "At the start of Birdsong, may discard this card to discard an enemy's crafted card.",
  ),
  ...effect(
    'bird',
    'Soup Kitchens',
    1,
    ['rabbit', 'fox', 'mouse'],
    'Your tokens now count toward rule, and each of your tokens counts twice.',
  ),

  ...effect(
    'fox',
    'False Orders',
    2,
    ['fox'],
    'In Birdsong, you may spend this card to force an enemy to move half their faction warriors, rounded up, from a clearing as you choose, ignoring rule.',
  ),
  ...partisans('fox', 'Fox', 'foxes'),
  ...effect(
    'fox',
    'Informants',
    2,
    ['fox', 'fox'],
    'In Evening, if you would draw cards, you may instead take one ambush card from the discard pile.',
  ),
  ...effect(
    'fox',
    'Propaganda Bureau',
    1,
    ['any', 'any', 'any'],
    'Once in Daylight, you may spend a card to replace an enemy warrior in a matching clearing with a warrior of your faction.',
  ),

  ...effect(
    'rabbit',
    'Charm Offensive',
    1,
    ['rabbit'],
    'At start of Evening, may draw a card and choose another player to score one point.',
  ),
  ...effect(
    'rabbit',
    'Coffin Makers',
    1,
    ['rabbit', 'rabbit'],
    'Warriors removed, not replaced, from the map to their supply are placed here. At start of Birdsong, score one point per five warriors here, then remove all warriors here.',
  ),
  ...partisans('rabbit', 'Rabbit', 'rabbits'),
  ...effect(
    'rabbit',
    'Swap Meet',
    2,
    ['rabbit'],
    'Once in Birdsong, may take a random card from another player and then give them a card.',
  ),
  ...effect(
    'rabbit',
    'Tunnels',
    2,
    ['rabbit'],
    'You treat clearings with your crafting pieces as adjacent. You may ignore paths when moving between them.',
  ),

  ...effect(
    'mouse',
    'League of Adventurous Mice',
    2,
    ['mouse'],
    'Once in Daylight, may exhaust an item in your Crafted Items box to take a move or initiate a battle.',
  ),
  ...effect(
    'mouse',
    'Master Engravers',
    1,
    ['mouse', 'mouse'],
    'Whenever you craft an item, score one extra point.',
  ),
  ...partisans('mouse', 'Mouse', 'mice'),
  ...effect(
    'mouse',
    'Murine Broker',
    1,
    ['mouse', 'mouse'],
    'Whenever another player crafts an item, draw a card.',
  ),
];
