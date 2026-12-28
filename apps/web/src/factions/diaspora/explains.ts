import type { Explained } from '../types.ts';

/** What the actions on the board do, for whoever points at one. */
export const explains: Record<string, Explained> = {
  craft: {
    brief: 'Using enclaves.',
    text: 'Get what a card in your hand gives. Each enclave works once a turn: a Peaceful one for its clearing’s suit or a frog, a Militant one only for a frog.',
    law: '16.4.1',
  },
  rally: {
    brief: '1 warrior at each Militant enclave.',
    text: 'Place 1 warrior at each of your Militant enclaves.',
    law: '16.4.2.1',
  },
  reconcile: {
    brief: 'Turn any Militant enclaves Peaceful. For each, whoever rules there draws a card.',
    text: 'Instead of rallying, turn any of your Militant enclaves Peaceful. Whoever rules there draws a card each time.',
    law: '16.4.2.2',
  },
  move: {
    brief: 'From any clearings, once from each.',
    text: 'To settle, first move into one clearing from any number of clearings next to it, once each. You also move along the river, whoever rules.',
    law: '16.5.1',
  },
  battle: {
    text: 'Settle by battling in one clearing, after moving in if you like. In the Evening you must battle once at each Militant enclave.',
    law: '16.5.1',
  },
  settle: {
    brief: 'A Peaceful one, if you rule.',
    text: 'Settle by placing a Peaceful enclave in a clearing that you rule and that has none, after moving in if you like.',
    law: '16.5.1',
  },
  provoke: {
    brief:
      'Turn a Peaceful enclave Militant, or place a Militant one on a river or with a warrior. Then 1 warrior at each Militant enclave, and discard a random card.',
    text: 'Turn a Peaceful enclave Militant, or place a Militant one on the river or where you have a warrior. Then each Militant enclave gets a warrior, and you lose a random card.',
    law: '16.5.2',
  },
  integrate: {
    brief: 'Spend a card: +1 per Peaceful enclave in matching clearings, frogs aside.',
    text: 'Once a turn, spend a card to score 1 point for each Peaceful enclave in clearings of its suit. Frogs score nothing.',
    law: '16.6.2',
  },
};

/** What the parts of the board are for. */
export const parts: Record<string, Explained> = {
  enclaves: {
    brief: '1 per clearing.',
    text: 'A Peaceful enclave adds the frog suit to its clearing. A Militant one covers the suit, so only frog cards match there. A clearing holds one at most.',
    law: '16.2.1',
  },
  fears: {
    text: 'After an enemy attacks you at a Peaceful enclave or removes one, every Peaceful enclave where they have pieces turns Militant and gets a warrior.',
    law: '16.2.5',
  },
  negotiations: {
    text: 'Once in their turn, an enemy with pieces at a Militant enclave may turn it Peaceful. If another player rules there, that player gets a card from them.',
    law: '16.2.6',
  },
  integrates: {
    text: 'What a card of each suit would score now. You can spend one card every Evening.',
    law: '16.6.2',
  },
  draws: {
    text: 'You draw 1 card every Evening, and more for Peaceful enclaves: 1 more from two on, 2 more from four on, 3 more from eight on.',
    law: '16.6.3',
  },
  pond: {
    brief:
      'Discarded frog cards lie here, face up. Whoever draws may take their first card from it. They are shuffled in again with the deck.',
    text: 'Every discarded frog card goes here instead of the discard pile. When you draw any number of cards, the first may come from the top of it. When the deck is shuffled again, so are these.',
    law: '16.2.3',
  },
};

/** What its pieces on the map do, for whoever points at one. Read by everybody, so nobody is "you". */
export const onMap: Record<string, Explained> = {
  peaceful: {
    text: 'Makes this a frog clearing too. An enemy who attacks the Diaspora here, or removes it, turns every Peaceful enclave where they have pieces Militant.',
    law: '16.2.5',
  },
  militant: {
    text: 'Makes this a frog clearing only. The Diaspora gather warriors here and have to battle here every Evening. Once in their turn, an enemy with pieces here can turn it Peaceful.',
    law: '16.2.6',
  },
};
