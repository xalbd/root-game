import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    text: 'Get what a card in your hand gives. Each roost works once a turn, for the suit of its clearing. Craft before you resolve the Decree.',
    law: '7.5.1',
  },
  recruit: {
    text: 'Every turn, each card here makes you recruit at a roost in a clearing of its suit.',
    law: '7.5.2.1',
  },
  move: {
    text: 'Every turn, each card here makes you move warriors out of a clearing of its suit.',
    law: '7.5.2.2',
  },
  battle: {
    text: 'Every turn, each card here makes you attack somebody in a clearing of its suit.',
    law: '7.5.2.3',
  },
  build: {
    text: 'Every turn, each card here makes you place a roost in a clearing of its suit that you rule and that has none.',
    law: '7.5.2.4',
  },
};
