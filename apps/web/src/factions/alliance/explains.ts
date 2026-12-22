import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  revolt: {
    text: 'Spend 2 supporters of the suit of a clearing with sympathy and without a base, if you still have that suit’s base. It removes everything enemies have there, and you place the base, warriors and an officer.',
    law: '8.4.1',
  },
  spread: {
    text: 'Spend supporters of a clearing’s suit to place sympathy there. It has to be next to other sympathy, if there is any, and scores points. It takes one more supporter where another player has 3 or more warriors.',
    law: '8.4.2',
  },
  craft: {
    text: 'Get what a card in your hand gives. Each sympathy token works once a turn, for the suit of its clearing.',
    law: '8.5.1',
  },
  mobilize: { text: 'Put a card from your hand on your supporters.', law: '8.5.2' },
  train: {
    text: 'Spend a card of the suit of a base on the map to get an officer. Each officer lets you do one thing every Evening.',
    law: '8.5.3',
  },
  move: {
    text: 'Move warriors to the next clearing. You have to rule the clearing they leave or the one they enter.',
    law: '8.6.1',
  },
  battle: { text: 'Attack somebody where you have warriors.', law: '8.6.1' },
  recruit: { text: 'Place a warrior in a clearing with a base.', law: '8.6.1' },
  organize: {
    text: 'Replace a warrior with sympathy, in a clearing that has none. It scores points.',
    law: '8.6.1',
  },
};
