import { CHARACTERS, type Character } from '@root/engine';
import type { Explained } from '../types.ts';
import { SPECIAL } from './words.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  move: {
    text: 'Exhaust boots to move to the next clearing. It takes one more if somebody hostile to you has warriors there.',
    law: '9.5.1',
  },
  battle: {
    text: 'Exhaust a sword to attack somebody in your clearing. You can’t roll more hits than you have undamaged swords.',
    law: '9.5.2',
  },
  explore: {
    text: 'Exhaust a torch to take an item from the ruin in your clearing. It scores 1 point.',
    law: '9.5.3',
  },
  aid: {
    text: 'Exhaust any item and give a card of your clearing’s suit to a player who has pieces there. You can take an item they crafted, and helping often enough improves how they see you, which scores points.',
    law: '9.5.4',
  },
  quest: {
    text: 'Exhaust the two items of a quest of your clearing’s suit. Then score points for your quests of that suit, or draw 2 cards.',
    law: '9.5.5',
  },
  strike: {
    text: 'Exhaust a crossbow to remove an enemy warrior from your clearing. If that player has none there, it removes one of their other pieces.',
    law: '9.5.6',
  },
  repair: { text: 'Exhaust a hammer to repair a damaged item.', law: '9.5.7' },
  craft: {
    text: 'Get what a card in your hand gives. Exhaust a hammer for each suit it asks for, and be in a clearing of that suit.',
    law: '9.5.8',
  },
  ...Object.fromEntries(
    Object.entries(CHARACTERS).map(([id, { action }]) => [
      action,
      { text: `Exhaust a torch. ${SPECIAL[id as Character].text}`, law: '9.5.9' },
    ]),
  ),
};
