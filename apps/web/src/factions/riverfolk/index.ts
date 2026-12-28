import { POST_POINTS } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { RiverfolkBoard } from './Board.tsx';
import { RiverfolkDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { RiverfolkStrip } from './Strip.tsx';
import { kept, SERVICE_EFFECTS, sentence } from './words.ts';

export const riverfolk: FactionUi = {
  id: 'riverfolk',
  name: 'Riverfolk Company',
  color: 'teal',
  figure: FIGURE,
  wooden: WOODEN,
  motif:
    'M-9-4Q-6-8-3-4T3-4T9-4V-1.5Q6 2.5 3-1.5T-3-1.5T-9-1.5ZM-9 3Q-6-1-3 3T3 3T9 3V5.5Q6 9.5 3 5.5T-3 5.5T-9 5.5Z',
  intro: {
    style:
      'You sell your cards, boats and fighters to the others, and use the warriors they pay with as your actions.',
    difficulty: 'Harder: what you can do depends on what the others buy',
  },
  pieces: {
    'post-fox': { one: 'a fox trade post', many: 'fox trade posts', icon: printed('post-fox') },
    'post-rabbit': { one: 'a rabbit trade post', many: 'rabbit trade posts', icon: printed('post-rabbit') },
    'post-mouse': { one: 'a mouse trade post', many: 'mouse trade posts', icon: printed('post-mouse') },
  },
  deciding: {
    'riverfolk.start': 'placing their first warriors',
    'riverfolk.firstPrices': 'setting what their services cost',
    'riverfolk.prices': 'setting what their services cost',
    'riverfolk.services': 'deciding whether to buy services',
    'riverfolk.pay': 'choosing which funds to use',
    'riverfolk.disruption': 'choosing which funds to lose',
  },
  actions: {
    move: 'Move',
    battle: 'Battle',
    craft: 'Craft a card',
    export: 'Export a card',
    draw: 'Draw a card',
    recruit: 'Recruit a warrior',
    establish: 'Place a trade post',
    price: 'Set a cost',
    start: 'Start',
  },
  piles: {},
  openHand: true,
  forOthers: {
    'buy-card': { name: 'Buy a card', text: SERVICE_EFFECTS.card },
    'buy-boats': { name: 'Buy Riverboats', text: SERVICE_EFFECTS.boats },
    'buy-mercenaries': { name: 'Buy Mercenaries', text: SERVICE_EFFECTS.mercenaries },
  },
  sentence,
  kept,
  abilities: () => [
    { name: 'Swimmers', text: 'Rivers are paths for the Riverfolk, whoever rules there.' },
    {
      name: 'For Sale',
      text: 'Their hand lies open. At the start of their Birdsong, the others may buy 1 service, and 1 more for each clearing with a trade post and pieces of theirs.',
    },
    {
      name: 'Trade Disruption',
      text: 'A trade post that is removed leaves the game, and half of the funds, rounded up, go back.',
    },
  ],
  more: () => [
    { name: 'Funds', text: 'Warriors paid by buyers. Each one is an action, or half a point if kept' },
  ],
  explains,
  parts,
  onMap,
  scores: [
    { what: 'Each trade post', piece: { kind: 'token', name: 'post-fox' }, points: [POST_POINTS] },
    { what: 'Every Birdsong, with 2, 4, 6, 8 or 10 funds left', points: [1, 2, 3, 4, 5] },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Each trade post scores 2 points. In Birdsong, every 2 funds that you didn’t use score 1 more, if you have a trade post on the map.',
      law: '11.4.2',
    },
    {
      title: 'Your turn',
      text: 'The others pay you with their warriors. In your Birdsong these become funds, and in Daylight each fund is an action. Commit a fund to move, battle, craft or draw, and it comes back. Spend it to recruit or place a trade post, and it goes back to its owner.',
      law: '11.5',
    },
    {
      title: 'Good to know',
      text: 'The others buy when their turn begins, so set costs that they will pay. They can buy one more service for each trade post in a clearing with their pieces.',
      law: '11.2.6.2',
    },
  ],
  setup: {
    'riverfolk.start': 'All your warriors start on the river, which is a path for you.',
    'riverfolk.firstPrices':
      'Click the costs on your board. The others pay with that many warriors, and every one of them is an action for you.',
  },
  firstTurn: {
    daylight:
      'You need 2 funds of whoever rules a clearing to place a trade post there. Recruit or move to rule one yourself, then click Trade post on your board.',
    'riverfolk.prices': 'Low costs sell more. The others buy when their turns begin.',
  },
  soon: {
    establish:
      'A trade post scores 2 points, and lets every player with pieces in its clearing buy one more service.',
    export: 'A card that you export brings you 1 more fund next turn, instead of what the card gives.',
    draw: 'More cards in your hand are more to choose from for the others.',
  },
  onBoard: ['price', 'draw'],
  Board: RiverfolkBoard,
  Strip: RiverfolkStrip,
  Details: RiverfolkDetails,
};
