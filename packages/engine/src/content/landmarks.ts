import type { Item, LandmarkId, Suit } from '../core/types.ts';

/** A landmark (Law 24). The texts are those of the official cards. */
export interface LandmarkInfo {
  id: LandmarkId;
  name: string;
  /** The name inside a sentence. */
  called: string;
  text: string;
  setup: string;
  /** Its clearing also counts as these, even where the printed suit is covered. */
  suits?: Suit[];
  /** Building slots it adds to its clearing. */
  slots?: number;
  /** While moving, clearings of this suit are next to its own. */
  linksSuit?: Suit;
}

const NOT_NEAR = 'It cannot have a landmark or be adjacent to one.';

export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'ferry',
    name: 'The Ferry',
    called: 'the Ferry',
    text: 'Once per turn, when moving from a clearing with the Ferry, you may move to an adjacent river clearing, ignoring paths, moving the Ferry along with the moving pieces. (Follow normal move rules. On the lake map, move to another coastal clearing.) If faction pieces move, their player draws one card. (If multiple factions are moved at the same time, each of their players draws one card.)',
    setup: `Place the Ferry in a clearing on the river. (On the lake map, place it in a coastal clearing.) ${NOT_NEAR}`,
  },
  {
    id: 'tower',
    name: 'The Tower',
    called: 'the Tower',
    text: "At the end of a player's Evening, if they rule the Tower's clearing, they score one point.",
    setup: 'Place the Tower in a clearing that has a ruin. It cannot have a landmark.',
  },
  {
    id: 'lostcity',
    name: 'Lost City',
    called: 'the Lost City',
    text: "The Lost City's clearing is treated as being fox, mouse, and rabbit suit.",
    setup: `Place the Lost City in a clearing on the river. (On the lake map, place it in a coastal clearing.) ${NOT_NEAR}`,
    suits: ['fox', 'rabbit', 'mouse'],
  },
  {
    id: 'treetop',
    name: 'Elder Treetop',
    called: 'the Elder Treetop',
    text: 'The Elder Treetop adds a building slot to its clearing. Whenever a player removes an enemy building from the Elder Treetop slot, they score an extra point. (Two in total, not one.)',
    setup: `Not recommended for two-player games. Place the Elder Treetop in a corner clearing. ${NOT_NEAR}`,
    slots: 1,
  },
  {
    id: 'blackmarket',
    name: 'Black Market',
    called: 'the Black Market',
    text: 'Once on their turn, a player with faction pieces at the Black Market may swap any one facedown card next to the Black Market with a card from their hand, placing it face down.',
    setup: `Place the Black Market in a clearing that has exactly one building slot and no ruin. ${NOT_NEAR} Three cards are placed face down next to it, and nobody looks at them.`,
  },
  {
    id: 'legendaryforge',
    name: 'Legendary Forge',
    called: 'the Legendary Forge',
    text: 'To craft an item on this card, you must have a faction piece at the Legendary Forge. (You still follow normal crafting rules.) Whenever you craft an item on this card, draw a card and score an extra point. (Score it even if you have Disdain or Contempt for Trade.)',
    setup: `Place the Legendary Forge in a clearing. ${NOT_NEAR} Its suit decides which items lie on the card: swords, the crossbow and the hammer for fox, bags and teapots for mouse, boots and coins for rabbit.`,
  },
  {
    id: 'mousehold',
    name: 'Mousehold',
    called: 'Mousehold',
    text: 'Mousehold adds the mouse suit to its clearing (even if the printed suit is covered). In battle, when warriors are removed from a different mouse clearing, their player may place them at Mousehold.',
    setup: `Place Mousehold in a mouse clearing. ${NOT_NEAR}`,
    suits: ['mouse'],
  },
  {
    id: 'foxburrow',
    name: 'Foxburrow',
    called: 'Foxburrow',
    text: 'Foxburrow adds the fox suit to its clearing (even if the printed suit is covered). While moving, you may treat fox clearings as adjacent to Foxburrow and ignore paths when moving between them.',
    setup: `Place Foxburrow in a fox clearing. ${NOT_NEAR}`,
    suits: ['fox'],
    linksSuit: 'fox',
  },
  {
    id: 'rabbittown',
    name: 'Rabbittown',
    called: 'Rabbittown',
    text: 'Rabbittown adds the rabbit suit to its clearing (even if the printed suit is covered). Once in Daylight, you may spend a rabbit card to place 1 warrior in Rabbittown for each other rabbit clearing with your pieces, then you must battle in Rabbittown.',
    setup: `Place Rabbittown in a rabbit clearing. ${NOT_NEAR}`,
    suits: ['rabbit'],
  },
];

export function getLandmark(id: LandmarkId): LandmarkInfo {
  const info = LANDMARKS.find((x) => x.id === id);
  if (!info) throw new Error(`unknown landmark ${id}`);
  return info;
}

/** What lies on the card of the Legendary Forge, by the suit of its clearing. All there is of each, on every map. */
export const FORGE_ITEMS: Record<Suit, Item[]> = {
  fox: ['sword', 'crossbow', 'hammer'],
  mouse: ['bag', 'tea'],
  rabbit: ['boot', 'coins'],
};
