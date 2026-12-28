import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  reveal: {
    text: 'Show a card to move, recruit, battle or assemble in a clearing of its suit. A bird fits everywhere. Any number of times. It comes back in the Evening, unless it is discarded.',
    law: '17.4',
  },
  move: {
    brief: 'From it.',
    text: 'Take a move from a clearing of the suit of the card you reveal.',
    law: '17.4.1',
  },
  recruit: {
    brief: '1 warrior.',
    text: 'Place 1 warrior in a clearing of the suit of the card you reveal.',
    law: '17.4.2',
  },
  battle: {
    brief: 'At an assembly, discard the card.',
    text: 'Battle in a clearing of the suit of the card you reveal. If you have an assembly there, the card is discarded.',
    law: '17.4.3',
  },
  assemble: {
    brief:
      'A closed assembly, if there is none, and any Loyalists. Discard the card if you don’t rule there.',
    text: "Place a closed assembly and any number of Loyalists in a clearing of the suit of the card you reveal. If you then don't rule there, the card is discarded.",
    law: '17.4.4',
  },
  banish: {
    brief: 'Battle without taking rolled hits. Yours only move warriors away.',
    text: 'With a fox, rabbit or mouse that comes back, battle at an assembly of its suit. You take no rolled hits, and yours force warriors to move to a clearing next to it that you choose.',
    law: '17.6.1.1',
  },
  agitate: {
    brief: 'Spend the card to gain 1 Loyalist and turn the assembly to governing.',
    text: 'Spend a fox, rabbit or mouse that comes back. You gain a Loyalist, and an assembly of its suit turns to governing.',
    law: '17.6.1.2',
  },
  empower: {
    brief: 'Roll a die. That many of your warriors turn into Loyalists, or +1 if you still rule.',
    text: 'With a bird that comes back, roll a die and remove that many of your warriors from an assembly. They become Loyalists, or you score 1 point if you still rule there.',
    law: '17.6.1.3',
  },
  craft: {
    brief: 'Using assemblies.',
    text: 'Get what a card in your hand gives. Each assembly works once a turn. If you craft nothing, you draw the cards that show on your Assemblies track instead.',
    law: '17.6.2',
  },
  draw: {
    text: 'Instead of crafting anything, draw a card for each card that shows on your Assemblies track.',
    law: '17.6.2',
  },
  remove: {
    brief: 'any assemblies. Those you rule govern.',
    text: 'Take any of your assemblies off the map. Those left where you rule then turn to governing.',
    law: '17.6.3',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  assemblies: {
    text: "Where one governs (open tent), the others can't craft, or place, take, remove or flip pieces, except in battle. On their turn they may entreat you to close it. You then place Loyalists there or gain one.",
    law: '17.2.3',
  },
  peacekeepers: {
    text: 'Your warriors at an assembly help to defend whoever is attacked there, except the Vagabond. They only take hits once the defender has no warriors left.',
    law: '17.2.5',
  },
  loyalists: {
    brief: 'Lose 1 per assembly an enemy removes. You may always remove some.',
    text: 'Up to 4 warriors who wait here to be placed at an assembly. You lose one for each assembly that an enemy removes.',
    law: '17.2.1',
  },
  revealed: {
    text: 'Cards you revealed this Birdsong. In the Evening they come back one by one, and each can do something at an assembly.',
    law: '17.6.1',
  },
  oversee: {
    text: 'Every Evening, count your governing assemblies in clearings where others have buildings or tokens: 1 scores 1 point, 2 or 3 score 2, 4 score 3, and 5 or 6 score 4.',
    law: '17.6.4',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  assembly: {
    text: 'While it is closed, it hinders nobody. But the Council helps to defend whoever is attacked here, except the Vagabond. It starts to govern in an Evening when the Council rules here.',
    law: '17.2.2',
  },
  governing: {
    text: 'While it governs, the others can’t craft with pieces here, or place, take, remove or flip any, except in battle. On their turn, they can make the Council close it.',
    law: '17.2.3',
  },
};
