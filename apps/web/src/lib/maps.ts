/** What sets each map apart, for whoever chooses one (Law 25). */
export const MAP_INTROS: Record<string, { text: string; law: string }> = {
  autumn: { text: 'The map of the base game, and the best one for a first game.', law: '25.1' },
  winter: { text: 'A river runs from side to side and divides the forests on its way.', law: '25.2' },
  lake: {
    text: 'Four clearings lie around a lake. The Ferry takes you from one to another, and you draw a card for it.',
    law: '25.3',
  },
  mountain: {
    text: 'Six paths are closed. Spend a card to open one for 1 point. Rule the clearing with the Tower at the end of your Evening for 1 point.',
    law: '25.4',
  },
  marsh: {
    text: 'Three clearings are flooded, others in every game. Only paths are left of them. With five or more players nothing is flooded, and Mousehold, Foxburrow and Rabbittown lie there.',
    law: '25.5',
  },
  gorge: {
    text: 'Long paths lead over a dam and a bridge, and link clearings that are far apart.',
    law: '25.6',
  },
};
