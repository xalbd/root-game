import type { CardInfo, ClearingSuit } from '../core/types.ts';
import { baseDeck } from './baseDeck.ts';
import { effect } from './cards.ts';

/*
 * The Squires and Disciples deck (Law 19.2). Its ambush, dominance and item cards are those of the base deck. Text and
 * costs are from Leder's pictures of the cards, https://github.com/LederCards/cards, without their misprints. Numbers
 * of copies are transcribed from haunt-roll-fail (MIT License), root/cards.scala.
 */

const squires = (suit: ClearingSuit, name: string) =>
  effect(
    suit,
    `${name} Squires`,
    1,
    [suit],
    `Once in Daylight, you may spend this or a ${suit} card to battle in or move from a ${suit} clearing.`,
  );
const friend = (suit: ClearingSuit, plural: string) =>
  effect(
    suit,
    `Friend of the ${plural}`,
    1,
    ['any', suit],
    `Once each turn, you may spend or reveal one ${suit} card (even ambush) as another suit (even bird). You cannot craft other Friend cards.`,
  );

export const squiresDeck: CardInfo[] = [
  ...baseDeck.filter((card) => card.kind !== 'effect'),

  ...effect(
    'bird',
    'Sky Couriers',
    2,
    ['any'],
    'At start of Birdsong, you may spend at least one card to draw one card for each spent plus one, then discard this.',
  ),
  ...effect(
    'bird',
    'Shadow Council',
    1,
    ['any', 'any'],
    'At start of Birdsong, you must spend a card to force a player to battle in a matching clearing against a defender you choose, then return this to hand.',
  ),
  ...effect(
    'bird',
    'Feather Rufflers',
    2,
    ['any', 'any'],
    'Place two warriors in a clearing with your pieces. Discard this.',
    false,
  ),
  ...effect(
    'bird',
    'Spy Network',
    1,
    ['any'],
    'Give a card to an enemy to take a crafted card from them into your hand. Shuffle this into the deck.',
    false,
  ),
  ...effect(
    'bird',
    'Silver-Tongue',
    1,
    ['any', 'any'],
    'During any one effect on your turn (action, ability, card, etc.), you may spend this or another card to treat a matching clearing with your pieces as one you rule.',
  ),

  ...squires('fox', 'Fox'),
  ...effect(
    'fox',
    'Apprentice',
    1,
    ['fox'],
    'At start of Birdsong, you must craft a card at no crafting cost. If you do, discard this. If you cannot, show your hand.',
  ),
  ...effect(
    'fox',
    'Supply Train',
    1,
    ['fox'],
    'After moving on your turn, you may return this to hand to move to or from your destination, even during a compound action (like March).',
  ),
  ...friend('fox', 'Foxes'),
  ...effect(
    'fox',
    'Tactician',
    1,
    ['any', 'fox'],
    'In battle, before the roll, you may return this to hand to move once to the battle clearing.',
  ),
  ...effect(
    'fox',
    'Bold Leadership',
    1,
    ['fox'],
    'When attacking in battle, you must deal one extra hit, then either return this to hand or spend a card matching the battle clearing.',
  ),

  ...squires('rabbit', 'Rabbit'),
  ...effect(
    'rabbit',
    'Riversteads',
    1,
    ['any', 'rabbit'],
    'At start of Birdsong, you must draw one card per river clearing with your pieces, then discard this.',
  ),
  ...effect(
    'rabbit',
    'Hidden Warrens',
    1,
    ['any', 'rabbit'],
    'At start of Birdsong, you may return this to hand to move from a clearing to any clearing of the same suit, ignoring rule and paths.',
  ),
  ...effect(
    'rabbit',
    'Standard Bearer',
    1,
    ['rabbit'],
    'After attacking in battle, you may return this to hand to battle in the same clearing, even during a compound action (like Delve).',
  ),
  ...effect(
    'rabbit',
    'Lookouts',
    1,
    ['any', 'rabbit'],
    'As defender in battle, before the roll, you must place one warrior in the battle clearing, then return this to hand or spend a card matching the clearing.',
  ),
  ...friend('rabbit', 'Rabbits'),
  ...effect(
    'rabbit',
    'The Faithful',
    1,
    ['rabbit'],
    "In battle, you may deal one extra hit. If so, reveal and discard the top card of the deck. If it doesn't match the battle clearing, discard this card too.",
  ),

  ...squires('mouse', 'Mouse'),
  ...friend('mouse', 'Mice'),
  ...effect(
    'mouse',
    'Brazen Demagogue',
    1,
    ['mouse'],
    'At end of Evening, you must take an available dominance card and discard this. You may activate it except to coalition. Do not remove your victory point marker.',
  ),
  ...effect(
    'mouse',
    'Raiding Party',
    1,
    ['mouse'],
    'After moving on your turn, you may return this to hand to battle in the destination, even during a compound action (like March).',
  ),
  ...effect(
    'mouse',
    'Mice-in-a-Bush',
    1,
    ['mouse'],
    'When defending in battle, you may spend this or a card matching the battle clearing to ambush: deal one hit immediately.',
  ),
];
