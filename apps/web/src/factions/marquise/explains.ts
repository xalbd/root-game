import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    brief: 'Using workshops.',
    text: 'Get what a card in your hand gives. Each workshop works once a turn, for the suit of its clearing. Craft before your first action.',
    law: '6.5',
  },
  battle: {
    text: 'Attack somebody where you have warriors.',
    law: '6.5.1',
  },
  move: {
    brief: 'Take two moves.',
    text: 'Make up to two moves. You have to rule the clearing you leave or the one you enter.',
    law: '6.5.2',
  },
  recruit: {
    brief: 'Once a turn: place 1 warrior at each recruiter.',
    text: 'Place one warrior at each recruiter. Once a turn.',
    law: '6.5.3',
  },
  build: {
    brief: 'Spend connected wood to place a building in a clearing you rule.',
    text: 'Pay wood to place a building in a clearing you rule. It scores points, and later ones score more.',
    law: '6.5.4',
  },
  overwork: {
    brief: 'Spend a card to place 1 wood at a sawmill in a matching clearing.',
    text: 'Spend a card of the suit of a clearing with a sawmill, to place 1 wood there.',
    law: '6.5.5',
  },
  extraAction: {
    brief: 'for each bird card you spend.',
    text: 'Spend a bird card to take one more action this turn.',
    law: '6.5',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  cost: { text: 'The wood it takes to place a building from the column below.', law: '6.5.4' },
  sawmill: {
    text: 'Each places 1 wood in its clearing at the start of your turn. Wood pays for buildings.',
    law: '6.4',
  },
  workshop: { text: 'Each works once a turn when you craft, for the suit of its clearing.', law: '6.2.1' },
  recruiter: {
    text: 'Recruiting places a warrior at each. With enough of them on the map you also draw more cards in the Evening.',
    law: '6.5.3',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  keep: {
    text: 'Only the Marquise can place pieces in this clearing. The others can still move in. Once it is removed, it never comes back.',
    law: '6.2.2',
  },
  wood: {
    text: 'Pays for new buildings, here or wherever the Marquise can bring it through clearings they rule.',
    law: '6.5.4',
  },
  sawmill: { text: 'Makes 1 wood here at the start of each turn of the Marquise.', law: '6.4' },
  workshop: {
    text: 'Crafts cards for the Marquise. It works once a turn, for the suit of its clearing.',
    law: '6.2.1',
  },
  recruiter: {
    text: 'Places 1 warrior here whenever the Marquise recruits, which they can do once a turn.',
    law: '6.5.3',
  },
};
