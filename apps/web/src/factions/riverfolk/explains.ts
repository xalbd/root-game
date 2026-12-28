import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  move: { text: 'Commit a fund to move. Rivers are paths for you, whoever rules there.', law: '11.5.1' },
  battle: { text: 'Commit a fund to battle in any clearing with your warriors.', law: '11.5.2' },
  craft: {
    brief: 'Put the funds on empty spaces of its suits under Posts.',
    text: 'Get what a card in your hand gives. For each suit it needs, commit a fund to an empty space of that suit under Trade posts.',
    law: '11.5.3',
  },
  export: {
    brief: 'The same, but discard the card and put a warrior into Payments.',
    text: 'Craft a card, but discard it instead of getting what it gives, and put one of your warriors into Payments.',
    law: '11.5.3.1',
  },
  draw: { brief: '1 card.', text: 'Commit a fund to draw a card.', law: '11.5.4' },
  recruit: {
    brief: 'Spend 1 fund: a warrior in any clearing on a river.',
    text: 'Spend a fund to place a warrior in any clearing on the river. The fund goes back to its owner.',
    law: '11.5.5',
  },
  establish: {
    brief: 'funds of a clearing’s ruler: a matching post and a warrior there, +2. Only 1 post per clearing.',
    text: 'Spend 2 funds of whoever rules a clearing to place a trade post and a warrior there, and score 2 points. Only one trade post for each clearing.',
    law: '11.5.6',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  services: {
    brief:
      'Mercenaries: in Daylight and Evening, the buyer battles and rules with Riverfolk warriors as if they were theirs. Hits are split between both.',
    text: 'What the others pay for each service, in warriors that go into Payments. They can buy one when their turn begins, and one more for each trade post in a clearing with their pieces. You can change the costs every Evening.',
    law: '11.2.6',
  },
  posts: {
    text: 'Each trade post scores 2 points. An empty space can hold a fund to craft with its suit. A trade post that is removed leaves the game, and you lose half of your funds.',
    law: '11.2.5',
  },
  funds: {
    text: 'What you can use now. Committed funds come back in your Birdsong, and spent ones go back to their owners. If you have a trade post on the map, you score 1 point in Birdsong for every 2 funds still here.',
    law: '11.2.4',
  },
  payments: {
    brief: 'For services.',
    text: 'What you were paid since your last turn. It moves into Funds in your Birdsong. If there is nothing, you get 2 of your own warriors first.',
    law: '11.4.1',
  },
  committed: { text: 'Funds that you used this turn. They come back in your Birdsong.', law: '11.4.3' },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  post: {
    text: 'Whoever has pieces here can buy one more service from the Riverfolk each turn. If it is removed, the Riverfolk lose half of their funds, and it never comes back.',
    law: '11.2.6',
  },
};
