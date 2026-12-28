import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  revolt: {
    brief:
      'Spend 2 supporters matching a sympathetic clearing. Remove all enemy pieces there. Place the matching base, 1 warrior per matching sympathetic clearing, and 1 officer.',
    text: 'Spend 2 supporters of the suit of a clearing with sympathy and without a base, if you still have that suit’s base. It removes everything enemies have there, and you place the base, warriors and an officer.',
    law: '8.4.1',
  },
  spread: {
    brief:
      'Spend matching supporters, as many as the track says, to place sympathy in a clearing next to other sympathy.',
    text: 'Spend supporters of a clearing’s suit to place sympathy there. It has to be next to other sympathy, if there is any, and scores points. It takes one more supporter where another player has 3 or more warriors.',
    law: '8.4.2',
  },
  craft: {
    brief: 'Using sympathy.',
    text: 'Get what a card in your hand gives. Each sympathy token works once a turn, for the suit of its clearing.',
    law: '8.5.1',
  },
  mobilize: {
    brief: 'Add a card from your hand to your supporters.',
    text: 'Put a card from your hand on your supporters.',
    law: '8.5.2',
  },
  train: {
    brief: 'Spend a card matching a base on the map to gain an officer.',
    text: 'Spend a card of the suit of a base on the map to get an officer. Each officer lets you do one thing every Evening.',
    law: '8.5.3',
  },
  move: {
    text: 'Move warriors to the next clearing. You have to rule the clearing they leave or the one they enter.',
    law: '8.6.1',
  },
  battle: { text: 'Attack somebody where you have warriors.', law: '8.6.1' },
  recruit: {
    brief: '1 warrior at a base.',
    text: 'Place a warrior in a clearing with a base.',
    law: '8.6.1',
  },
  organize: {
    brief: 'Replace a warrior with sympathy.',
    text: 'Replace a warrior with sympathy, in a clearing that has none. It scores points.',
    law: '8.6.1',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  supporters: {
    text: 'Cards that you spend on sympathy and revolts, each only for its suit. They don’t count as cards in your hand. Without a base on the map, only 5 fit.',
    law: '8.2.3',
  },
  bases: {
    brief:
      'When a base is removed, discard all supporters of its suit, birds too, and remove half of your officers, rounded up. Without any base, only 5 supporters may stay.',
    text: 'A revolt places one in a clearing of its suit. There you can recruit, train officers with cards of its suit, and draw 1 more card every Evening. If it is removed, you lose all supporters of its suit, birds too, and half of your officers, rounded up.',
    law: '8.2.4',
  },
  officers: {
    text: 'Each lets you do one thing every Evening: move, battle, recruit or organize.',
    law: '8.6.1',
  },
  sympathy: {
    brief: '1 token per clearing. Costs 1 more supporter where another player has 3 or more warriors.',
    text: 'Above is what the next token costs in supporters, and on its space what it scores. Whoever moves warriors into a clearing with sympathy, or removes it, has to give you a card.',
    law: '8.2.6',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  sympathy: {
    text: 'Any other player who moves warriors in here, or removes it, has to give the Alliance a matching card. The Alliance can start a revolt here, and they craft with it.',
    law: '8.2.6',
  },
  base: {
    text: 'The Alliance recruit here, train officers with cards of its suit, and draw 1 more card every Evening. If it is removed, they lose their supporters of its suit and half of their officers.',
    law: '8.2.4',
  },
};
