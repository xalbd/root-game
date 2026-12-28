import { CHARACTERS, type Character } from '@root/engine';
import type { Explained } from '../types.ts';
import { SPECIAL, specialAction } from './words.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  move: {
    brief: 'Not into forests.',
    text: 'Exhaust boots to move to the next clearing. It takes one more if somebody hostile to you has warriors there.',
    law: '9.5.1',
  },
  battle: {
    brief: 'At most 1 hit per undamaged sword.',
    text: 'Exhaust a sword to attack somebody in your clearing. You can’t roll more hits than you have undamaged swords.',
    law: '9.5.2',
  },
  explore: {
    brief: 'Take an item from a ruin here: +1.',
    text: 'Exhaust a torch to take an item from the ruin in your clearing. It scores 1 point.',
    law: '9.5.3',
  },
  aid: {
    brief: 'Give a matching card here. May take a crafted item.',
    text: 'Exhaust any item and give a card of your clearing’s suit to a player who has pieces there. You can take an item they crafted, and helping often enough improves how they see you, which scores points.',
    law: '9.5.4',
  },
  quest: {
    brief: 'Complete a quest here, then replace it.',
    text: 'Exhaust the two items of a quest of your clearing’s suit. Then score points for your quests of that suit, or draw 2 cards.',
    law: '9.5.5',
  },
  strike: {
    brief: 'Removes a piece here, warriors first.',
    text: 'Exhaust a crossbow to remove an enemy warrior from your clearing. If that player has none there, it removes one of their other pieces.',
    law: '9.5.6',
  },
  repair: { brief: '1 damaged item.', text: 'Exhaust a hammer to repair a damaged item.', law: '9.5.7' },
  craft: {
    brief: 'Hammers match your clearing.',
    text: 'Get what a card in your hand gives. Exhaust a hammer for each suit symbol on it, in a clearing of that suit.',
    law: '9.5.8',
  },
  ...Object.fromEntries(
    (Object.keys(CHARACTERS) as Character[]).map((id) => {
      const { short, text, law, cost } = SPECIAL[id];
      const brief = `${short}.`;
      return [specialAction(id), { brief, text: cost === 'torch' ? `Exhaust a torch. ${text}` : text, law }];
    }),
  ),
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  crafted: {
    text: 'Crafted cards with a lasting effect, at most one of each. Items go to the satchel.',
    law: '4.1.3',
  },
  satchel: {
    brief: 'Items you gain come face up.',
    text: 'The items you can use. Using one turns it face down, and some turn up again every Birdsong.',
    law: '9.2.5',
  },
  damaged: {
    brief: 'Useless until repaired.',
    text: 'Every hit you take damages an item. It is of no use until you repair it with a hammer, or rest in a forest.',
    law: '9.2.7',
  },
  quests: {
    text: 'To complete one, stand in a clearing of its suit and exhaust the two items it shows. Then score 1 point for each quest of that suit you have completed, or draw 2 cards.',
    law: '9.5.5',
  },
  hostile: {
    text: 'Players whose warrior you removed. In battle in your turn you score 1 point more for each piece of theirs you remove. Entering a clearing with their warriors takes one more boot. Aid doesn’t win them back.',
    law: '9.2.9.3',
  },
  indifferent: {
    text: 'Where everybody starts. Aid a player in one turn as often as it says on the next space to move them there, and score its points.',
    law: '9.2.9.1',
  },
  allied: {
    text: 'Aiding them scores 2 points every time. Their warriors can move with you and fight beside you against others.',
    law: '9.2.9.2',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  pawn: {
    text: 'It can’t be removed and doesn’t count for who rules. It moves whoever rules. Hits damage the items of the Vagabond instead.',
    law: '9.2.2',
  },
};
