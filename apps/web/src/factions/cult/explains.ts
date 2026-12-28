import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  battle: {
    brief: 'There.',
    text: 'Spend acolytes to battle in a clearing of the Outcast suit.',
    law: '10.4.3.1',
  },
  move: {
    brief: 'From there. May then battle.',
    text: 'Spend acolytes to move warriors out of a clearing of the Outcast suit. Then you may battle where they arrive.',
    law: '10.4.3.1',
  },
  convert: {
    brief: 'Enemy warrior into yours.',
    text: 'Spend acolytes to replace an enemy warrior in a clearing of the Outcast suit with one of yours.',
    law: '10.4.3.2',
  },
  sanctify: {
    brief: 'Enemy building to garden.',
    text: 'Spend acolytes to replace an enemy building in a clearing of the Outcast suit with a garden of that suit.',
    law: '10.4.3.3',
  },
  build: {
    brief: 'Garden in a matching clearing you rule.',
    text: 'Reveal a card to place a garden in a clearing of its suit that you rule. The card comes back in the Evening.',
    law: '10.5.1',
  },
  recruit: {
    brief: 'Warrior in a matching clearing.',
    text: 'Reveal a card to place a warrior in any clearing of its suit. The card comes back in the Evening.',
    law: '10.5.2',
  },
  ritual: {
    brief: 'Once per suit. The card is discarded.',
    text: 'Spend a card to score the points that your gardens of its suit uncover. Once a turn for each suit.',
    law: '10.5.3',
  },
  sacrifice: {
    brief: 'Warrior to your acolytes.',
    text: 'Reveal a bird card to place a warrior on your acolytes. The card comes back in the Evening.',
    law: '10.5.4',
  },
  craft: {
    brief: 'Using gardens in Outcast clearings.',
    text: 'Get what a card in your hand gives. Only gardens of the Outcast suit work, each once a turn.',
    law: '10.6.2',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  outcast: {
    brief:
      'Every Birdsong, the most common suit among the Lost Souls, birds aside. If it doesn’t change, it is Hated: conspiracies cost 1 acolyte less.',
    text: 'Conspiracies happen in clearings of this suit, and only gardens of this suit craft. When your turn begins, the suit with the most Lost Souls becomes the Outcast. If it already was, or if no suit has the most, the Outcast is Hated, and conspiracies cost 1 acolyte less.',
    law: '10.4.1',
  },
  lostSouls: {
    brief: 'All discarded cards.',
    text: 'Every card that anybody discards or spends comes here. When the Cult’s turn begins, the most common suit among them, birds aside, becomes the Outcast, and they are all discarded.',
    law: '10.2.6',
  },
  revealed: {
    text: 'Shown this turn for rituals. They go back to their hand in the Evening.',
    law: '10.6.1',
  },
  acolytes: {
    text: 'Warriors you lose as the defender in battle come here, and those you sacrifice. They pay for conspiracies, and go back to your supply.',
    law: '10.2.3',
  },
  gardens: {
    text: 'Each garden you build uncovers what you score with a card of its suit. The second of a suit also lets you draw 1 more card every Evening. You rule every clearing with a garden. When one is removed, you lose a random card.',
    law: '10.5.3',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  ruler: {
    text: 'The Cult rules every clearing with a garden, whoever else is there. Anywhere else, whoever has the most warriors and buildings rules.',
    law: '10.2.4',
  },
  garden: {
    text: 'The Cult rules this clearing, whoever else is here. The more gardens of a suit, the more the Cult scores by spending a card of it. If one is removed, the Cult loses a random card.',
    law: '10.2.4',
  },
};
