import type { Explained } from '../types.ts';

export const parts: Record<string, Explained> = {
  order: {
    text: 'Drawn from the deck at the start of its turn. Its suit decides where the bot acts, and some bots what they do.',
    law: 'Rootbotics 2.7',
  },
  traits: {
    text: 'Chosen before the game. Each trait changes a rule and makes the bot stronger. Point at one to read it.',
    law: 'Rootbotics 3.3',
  },
  crafted: {
    text: 'Items that it crafted, for 1 point each and without any crafting pieces.',
    law: 'Rootbotics 1.1',
  },
};
