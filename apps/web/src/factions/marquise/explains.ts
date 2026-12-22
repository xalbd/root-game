import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    text: 'Get what a card in your hand gives. Each workshop works once a turn, for the suit of its clearing. Craft before your first action.',
    law: '6.5',
  },
  battle: { text: 'Attack somebody where you have warriors.', law: '6.5.1' },
  move: {
    text: 'Make up to two moves. You have to rule the clearing you leave or the one you enter.',
    law: '6.5.2',
  },
  recruit: { text: 'Place one warrior at each recruiter. Once a turn.', law: '6.5.3' },
  build: {
    text: 'Pay wood to place a building in a clearing you rule. It scores points, and later ones score more.',
    law: '6.5.4',
  },
  overwork: {
    text: 'Spend a card of the suit of a clearing with a sawmill, to place 1 wood there.',
    law: '6.5.5',
  },
  extraAction: { text: 'Spend a bird card to take one more action this turn.', law: '6.5' },
};
