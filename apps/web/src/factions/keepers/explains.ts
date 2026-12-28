import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  encamp: {
    brief:
      'Once per clearing: a waystation for a warrior. If you have neither on the map, place both at its edge.',
    text: 'Swap a warrior for a waystation, with either side up. Once per clearing. If you have nothing on the map, a waystation and a warrior come back at its edge.',
    law: '15.4.1',
  },
  decamp: {
    brief: 'Once per clearing: a warrior for a waystation.',
    text: 'Swap a waystation for a warrior. Once per clearing.',
    law: '15.4.2',
  },
  recruit: {
    brief: 'Per card spent, 2 warriors at a matching waystation.',
    text: 'Spend a card to place 2 warriors at a waystation in a clearing of its suit. Any number of times.',
    law: '15.4.3',
  },
  craft: {
    brief: 'Using waystations.',
    text: 'Get what a card in your hand gives. Each waystation on the map works once a turn, whatever its type.',
    law: '15.2.3',
  },
  move: {
    text: 'For each card in the column, move out of a clearing of its suit. Each warrior can carry one relic along.',
    law: '15.5.2.1',
  },
  battle: {
    text: 'For each card in the column, battle in a clearing of its suit if there is an enemy. Then you may delve there.',
    law: '15.5.2.2',
  },
  delve: {
    brief:
      'Where you rule with a warrior, turn over a relic from a forest next to it and move it in. If it is worth more than the clearings you rule around that forest, discard the card.',
    text: 'In a clearing you rule with a warrior of yours, take a relic from a forest next to it and turn it over. If you rule fewer clearings around that forest than it is worth, you lose the card you used.',
    law: '15.5.2.2',
  },
  recover: {
    brief:
      'Take and score relics that match waystations there. If one is worth more than the matching clearings you rule, discard the card.',
    text: 'Where you have a waystation of the same type, take a relic onto your board for as many points as it is worth. If you rule fewer clearings of that suit than it is worth, you lose the card you used. Otherwise you may recover another there.',
    law: '15.5.2.3',
  },
  addToRetinue: {
    text: 'Any number of cards from your hand, into any columns. Or shift one card instead. There is room for 10.',
    law: '15.6.2',
  },
  shiftRetinue: {
    brief: 'Instead of adding any.',
    text: 'Move one card of your Retinue to another column, instead of adding cards.',
    law: '15.6.2',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  retinue: {
    brief: 'Left to right, each in a matching clearing.',
    text: 'Every card acts once each Daylight, the columns from left to right. A bird works in any clearing. Cards stay, unless a relic was worth too much.',
    law: '15.5.2',
  },
  relics: {
    text: 'Recovered relics score what they are worth, and 2 more points for each column with one of all three types.',
    law: '15.5.2.3.2',
  },
  waystations: {
    text: 'You recover relics of the type that a waystation shows, craft with it, and draw 1 more card for each on the map.',
    law: '15.2.2',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  relic: {
    text: 'The Keepers dig relics out of forests and carry them to a waystation of the same type, to score what they are worth. An enemy who removes one from a clearing scores 2 points.',
    law: '15.2.1',
  },
  waystation: {
    text: 'The Keepers recover relics of the type it shows here. They also recruit here, craft with it once a turn, and draw 1 more card every Evening.',
    law: '15.2.2',
  },
};
