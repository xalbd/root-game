import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  build: {
    brief: 'Reveal a card: a citadel or market in a matching clearing you rule.',
    text: 'Reveal a card to place a citadel or market in a clearing of its suit that you rule. The card comes back in the Evening, unless it is a bird.',
    law: '12.5.1.1',
  },
  recruit: { brief: '1 to the Burrow.', text: 'Place a warrior in the Burrow.', law: '12.5.1.2' },
  move: {
    text: 'Move warriors along a path you rule either end of, or between the Burrow and a clearing with a tunnel.',
    law: '12.5.1.3',
  },
  battle: { text: 'Battle in any clearing with your warriors.', law: '12.5.1.4' },
  dig: {
    brief:
      'Spend a card: a tunnel in a matching clearing without one, and up to 4 warriors there from the Burrow. With all 3 on the map, move one.',
    text: 'Spend a card to place a tunnel in any clearing of its suit, and move 1 to 4 warriors there from the Burrow. With all three on the map, one of them moves.',
    law: '12.5.1.5',
  },
  craft: {
    brief: 'Using citadels and markets.',
    text: 'Get what a card in your hand gives. Citadels and markets both work, each once a turn.',
    law: '12.6.2',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  ministers: {
    brief: 'Once a turn, sway one: reveal cards matching clearings with your pieces, 1 card per clearing.',
    text: 'Once a turn, after your actions, you may sway one: reveal as many cards as their rank costs, each for a different clearing of its suit with your pieces. You score for the crown right away. From your next turn on, they act once a turn.',
    law: '12.5.3',
  },
  buildings: {
    text: 'Each citadel on the map brings more warriors every Birdsong, each market more cards every Evening. When any are removed, your highest minister leaves, their crown is gone for good, and you lose a random card.',
    law: '12.2.3',
  },
  tunnels: {
    text: 'The Burrow is next to every clearing with a tunnel. Nobody else can enter it.',
    law: '12.2.2',
  },
  revealed: {
    text: 'Shown this turn to build or to sway. In the Evening, birds are discarded and the others go back to the hand.',
    law: '12.6.1',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  citadel: {
    text: 'Brings the Duchy more warriors every turn, and they craft with it. If it is removed, they lose their highest minister and a random card.',
    law: '12.2.3',
  },
  market: {
    text: 'Lets the Duchy draw more cards every Evening, and they craft with it. If it is removed, they lose their highest minister and a random card.',
    law: '12.2.3',
  },
  tunnel: {
    text: 'Links this clearing to the Burrow, so that warriors of the Duchy can move between them. Nobody else can enter the Burrow.',
    law: '12.2.2',
  },
};
