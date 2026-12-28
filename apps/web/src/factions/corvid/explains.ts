import type { Explained } from '../types.ts';
import { PLOT_WORDS } from './words.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    brief: 'Using plots, face up or down.',
    text: 'Get what a card in your hand gives. Each plot on the map works once a turn, face up or down.',
    law: '13.4.1',
  },
  flip: {
    brief: 'Plots where you have warriors. Each: +1 per face-up plot on the map, then its effect.',
    text: 'Turn a plot face up where you have a warrior, and score 1 point for each face-up plot on the map, this one included. Any number of times.',
    law: '13.4.2',
  },
  recruit: {
    brief: 'Once: spend a card for 1 warrior in each matching clearing.',
    text: 'Once a turn, spend a card to place a warrior in every clearing of its suit. A bird works for one suit of your choice.',
    law: '13.4.3',
  },
  move: { text: 'Move warriors along any path, whoever rules there.', law: '13.5.1' },
  plot: {
    brief:
      'Place one face down where there is none. Costs 1 warrior there, and 1 more per plot placed this turn.',
    text: 'Place a plot face down in a clearing without one. It takes a warrior from there, and one more for each plot you have placed this turn.',
    law: '13.5.2',
  },
  battle: { text: 'Battle in any clearing with your warriors.', law: '13.5.3' },
  trick: {
    brief: 'Swap 2 plots, both face up or both face down.',
    text: 'Swap two plots on the map, both face up or both face down.',
    law: '13.5.4',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  plots: {
    text: 'Two of each. Only you know which one lies face down where. An enemy with pieces there may show you a matching card and guess: if they are right it is removed for a point, if not you keep the card.',
    law: '13.2.4',
  },
  exert: {
    brief: '1 more action from Daylight, then don’t draw.',
    text: 'In the Evening you may take one more action from Daylight. Then you draw no cards this turn.',
    law: '13.6.1',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  plot: {
    text: 'Face down: a bomb, a snare, an extortion or a raid. An enemy with pieces here can show a matching card on their turn and guess which. If they are right it is removed, if not the Corvids get the card. Attacked here, the Corvids deal 1 more hit.',
    law: '13.2.4',
  },
  ...PLOT_WORDS,
};
