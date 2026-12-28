import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    brief: 'Using strongholds.',
    text: 'Get what a card in your hand gives, before your first action. Each stronghold works once a turn. You keep an item for your Hoard, or remove it for good to score its points.',
    law: '14.2.3',
  },
  move: {
    text: 'Move warriors along a path you rule either end of. To advance, the warlord has to go, with any number of others.',
    law: '14.5.2',
  },
  battle: {
    text: 'Battle in any clearing with your warriors, or when you advance, where your warlord is. If the defender has a crafted item, you may loot: your die deals no hits, but if you rule the clearing afterwards, you take one.',
    law: '14.2.5',
  },
  build: {
    brief: 'Spend a card: a stronghold in a matching clearing you rule.',
    text: 'Spend a card to place a stronghold in a clearing of its suit that you rule.',
    law: '14.5.2.3',
  },
  incite: {
    brief: 'Per card spent, a mob in a matching clearing with your warriors and no mob.',
    text: 'Spend a card to place a mob in a clearing of its suit where you have a warrior. Any number of times.',
    law: '14.6.1',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  mood: {
    text: 'Every Birdsong you choose a different one. One that shows an item from your Hoard is closed to you.',
    law: '14.4.4',
  },
  hoard: {
    brief: 'Fill from the left. One too many: +1, and an item of that track leaves the game.',
    text: 'Items you craft, loot or find in ruins. Boots, bags and coins raise your Command, the others your Prowess. An item too many leaves the game for a point.',
    law: '14.2.4',
  },
  command: { text: 'How many times you may move, battle or build in Daylight.', law: '14.5.2' },
  prowess: {
    text: 'How many times your warlord may advance, which is a move and then a battle, and how many warriors join them in Birdsong.',
    law: '14.5.3',
  },
  oppress: {
    brief: 'Clearings you rule with your pieces and no enemy’s:',
    text: 'In the Evening you score for the clearings you rule that have a piece of yours and none of an enemy.',
    law: '14.6.2',
  },
  mobs: {
    text: 'When your turn begins, each mob removes all enemy buildings and tokens in its clearing and takes the item from a ruin. Then the mob die places one more, next to another mob.',
    law: '14.4.1',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  stronghold: {
    text: 'Brings 1 warrior here every turn, and the Hundreds craft with it once a turn.',
    law: '14.4.2',
  },
  mob: {
    text: 'When the turn of the Hundreds begins, it removes all enemy buildings and tokens here and takes an item from a ruin here. Then one more mob appears next to a mob, if the die finds a place.',
    law: '14.4.1',
  },
  warlord: {
    text: 'A warrior who can only be removed in battle. More warriors join them here every turn, and they lead the advance: a move and then a battle. If they are gone, another warrior takes their place next turn.',
    law: '14.2.2',
  },
};
