import { CAPTAIN_IDS } from '@root/engine';
import type { Explained } from '../types.ts';
import { CAPTAIN_WORDS } from './words.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  move: {
    text: 'Move your Captain, and any Skunks there along with them. In and out of forests it doesn’t matter who rules.',
    law: '18.5.1.1',
  },
  battle: {
    text: 'Battle where your Captain is. One warrior you hit becomes your prisoner, and you place acclaim there if your Captain stays.',
    law: '18.5.1.2',
  },
  filch: {
    brief:
      'Once: take an item crafted by a player there, or craft 1 card with your Captain. An item then scores nothing.',
    text: 'Once per turn: take an item somebody crafted who has pieces where your Captain is, or craft a card with your Captain. An item crafted this way scores nothing.',
    law: '18.5.1.3',
  },
  trick: {
    text: 'What your Captain is good at: other items than usual for an item action. First choose the items, then the action.',
    law: '18.5.1.4',
  },
  dash: {
    brief: 'Move your Captain up to twice.',
    text: 'Flip a boot. Move your Captain up to twice, whoever rules.',
    law: '18.5.1.4.1',
  },
  assault: {
    brief: 'Battle. Each warrior hit is a prisoner.',
    text: 'Flip a sword. Battle where your Captain is, and take every warrior you hit prisoner, each to a forest of its own.',
    law: '18.5.1.4.2',
  },
  skirmish: {
    brief: 'Battle from a forest, ignoring 1 hit.',
    text: 'Flip a crossbow. Move your Captain out of a forest and battle there. The first hit you take is ignored.',
    law: '18.5.1.4.3',
  },
  nab: {
    brief: 'Battle. If hit, into a forest, else may move.',
    text: 'Flip a bag. Battle where your Captain is. If they are hit, they slip into a forest instead of being removed. If not, they may move afterwards.',
    law: '18.5.1.4.4',
  },
  revel: {
    brief: 'Acclaim and a Skunk. With acclaim there, 2 Skunks.',
    text: 'Flip a tea. Place acclaim and a Skunk with your Captain, or 2 Skunks if there is acclaim already. In a forest, just a Skunk.',
    law: '18.5.1.4.5',
  },
  gift: {
    brief: 'Acclaim and draw 1. With acclaim there, draw 2.',
    text: 'Flip coins. Place acclaim with your Captain and draw a card, or draw 2 if there is acclaim already. In a forest, just draw a card.',
    law: '18.5.1.4.6',
  },
  serve: {
    brief: 'Acclaim. With acclaim there, craft with all of its suit.',
    text: 'Flip a hammer. Place acclaim with your Captain. If there is some already, craft with all acclaim in clearings of the same suit instead, which does score.',
    law: '18.5.1.4.7',
  },
  protect: {
    brief: 'Once per acclaim: a matching card for a Skunk.',
    text: 'Once at each acclaim, spend a card of its suit to place a Skunk there.',
    law: '18.6.2',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  captains: {
    text: 'One Captain acts each turn, and then lies face down. Once all three have, you take it easy: Captains and items turn face up again.',
    law: '18.5.2',
  },
  stash: {
    text: 'Each item can be turned face down for its own action. They all turn face up again when you take it easy. Items you craft or filch join them.',
    law: '18.2.2',
  },
  crew: {
    text: 'Skunks go along with a Captain who moves, and take hits before a Captain does.',
    law: '18.2.5',
  },
  mock: {
    brief: '+1 per 2 prisoners, +1 per 2 acclaim on the map.',
    text: 'Every Evening you score 1 point for every 2 prisoners in the forests, and 1 for every 2 acclaim on the map.',
    law: '18.6.1',
  },
  prisoners: {
    text: 'A warrior you hit goes to a forest next to the battle that holds no prisoners. When you take it easy, whoever has the most may free those around one clearing.',
    law: '18.2.6',
  },
  crafted: { text: 'Crafted cards with a lasting effect. Items go to the Stash.', law: '18.2.2' },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  acclaim: { text: 'Every 2 acclaim on the map score 1 point for the Knaves every Evening.', law: '18.6.1' },
  prisoner: {
    text: 'Held by the Knaves, who score 1 point every Evening for every 2 prisoners in the forests.',
    law: '18.6.1',
  },
  ...Object.fromEntries(
    CAPTAIN_IDS.map((id) => [
      id,
      {
        text: `${CAPTAIN_WORDS[id].short}. A Captain fights like a warrior, but is only hit once no Skunks are left there.`,
        law: '18.2.5',
      },
    ]),
  ),
};
