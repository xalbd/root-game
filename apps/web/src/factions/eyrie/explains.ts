import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    brief: 'Using roosts.',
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

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  roosts: {
    text: 'Every Evening you score the number on the last space without a roost. Each roost on the map uncovers one more. A clearing holds only one.',
    law: '7.6.1',
  },
  turmoil: {
    brief: 'If an order can’t be carried out.',
    text: 'Every card in the Decree has to be carried out, in this order. If one can’t be, all of this happens at once.',
    law: '7.7',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  ruler: {
    text: 'Whoever has the most warriors and buildings in a clearing rules it. If the Eyrie are tied for the most, they rule.',
    law: '7.2.2',
  },
  roost: {
    text: 'The more roosts are on the map, the more points the Eyrie score every Evening. They also recruit at roosts, and craft with each once a turn.',
    law: '7.6.1',
  },
};
