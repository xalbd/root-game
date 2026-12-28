import { type AllianceSummary, SYMPATHY_TRACK } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { AllianceBoard } from './Board.tsx';
import { AllianceDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { AllianceStrip } from './Strip.tsx';
import { sentence } from './words.ts';

const supporters = (n: number) =>
  `choose which ${n === 1 ? 'supporter to spend' : `${n} supporters to spend`}`;

export const alliance: FactionUi = {
  id: 'alliance',
  name: 'Woodland Alliance',
  color: 'green',
  figure: FIGURE,
  wooden: WOODEN,
  hasBack: true,
  intro: {
    style:
      'You start with nothing on the map. Collect supporters, spread sympathy from clearing to clearing, then rise up in revolt and take them over.',
    difficulty: 'Harder: slow to start, and works in its own way',
  },
  pieces: {
    sympathy: { one: 'a sympathy token', many: 'sympathy tokens', icon: printed('sympathy') },
    'base-fox': { one: 'the fox base', many: 'fox bases', icon: printed('base-fox') },
    'base-rabbit': { one: 'the rabbit base', many: 'rabbit bases', icon: printed('base-rabbit') },
    'base-mouse': { one: 'the mouse base', many: 'mouse bases', icon: printed('base-mouse') },
  },
  deciding: {
    'alliance.outrage': 'paying for Outrage',
    'alliance.supporters': 'discarding supporters',
  },
  actions: {
    revolt: 'Revolt',
    spread: 'Spread sympathy',
    craft: 'Craft a card',
    train: 'Train an officer',
    mobilize: 'Mobilize a supporter',
    move: 'Move',
    battle: 'Battle',
    recruit: 'Recruit',
    organize: 'Organize',
  },
  spreads: { revolt: supporters, spread: supporters },
  piles: { supporters: 'supporters' },
  secretPiles: ['supporters'],
  boxed: { one: 'officer', many: 'officers' },
  warning(option, { summary }) {
    const { capacity, operationsLeft } = summary as AllianceSummary;
    switch (option.action) {
      case 'revolt':
        return 'This removes everything your enemies have there. Then you place the base, 1 warrior for each clearing of its suit with your sympathy, and 1 officer.';
      case 'mobilize':
        if (option.to?.at !== 'discard') return null;
        return `Without a base you can hold only ${capacity} supporters, so this card is wasted.`;
      case 'end':
        if (!operationsLeft) return null;
        return `You have ${operationsLeft === 1 ? 'an operation' : `${operationsLeft} operations`} left. Ending your turn draws cards, so it can't simply be undone.`;
      default:
        return null;
    }
  },
  sentence,
  abilities: () => [
    {
      name: 'Outrage',
      text: 'Whoever removes sympathy, or moves warriors into its clearing, adds a matching card from their hand to the supporters. If they have none, they show their hand, and the Alliance adds a card from the deck.',
    },
    { name: 'Guerrilla War', text: 'When defending, the Alliance deal the higher roll.' },
  ],
  explains,
  parts,
  onMap,
  scores: [
    {
      what: 'Sympathy',
      piece: { kind: 'token', name: 'sympathy' },
      points: SYMPATHY_TRACK.points,
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Place sympathy tokens. The first ones score little, and later ones up to 4 points each.',
      law: '8.4.2',
    },
    {
      title: 'Your turn',
      text: 'Spend supporters to spread sympathy, or to revolt: that removes all enemy pieces from a clearing and gives you a base there. Then turn cards into supporters and officers. In the Evening, each officer can act once.',
      law: '8.4',
    },
    {
      title: 'Good to know',
      text: 'Whoever moves warriors into a clearing with sympathy, or removes the token, has to give you a matching card as a supporter.',
      law: '8.2.6',
    },
  ],
  soon: {
    revolt:
      'A revolt costs 2 supporters. It removes every enemy piece in that clearing, and brings you a base, warriors and an officer.',
    train: 'Each officer is one more operation every Evening: move, battle, recruit or organize.',
    organize:
      'Organize turns a warrior into a sympathy token, which scores. No supporters are needed for it.',
    recruit: 'Recruit places a warrior in a clearing with a base. Later you can organize with it.',
    spread:
      'You need sympathy in a clearing before you can revolt there. Later tokens cost more supporters and score more.',
  },
  firstTurn: {
    birdsong:
      'Spread sympathy with your supporters: they pay for it, with cards of the clearing’s suit. The more sympathy, the more points.',
    daylight:
      'Mobilize cards from your hand to get supporters for your next turn. You need a base before you can train officers.',
  },
  Board: AllianceBoard,
  Strip: AllianceStrip,
  Details: AllianceDetails,
};
