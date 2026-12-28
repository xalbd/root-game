import { type CultSummary, GARDENS_TRACK } from '@root/engine';
import { printed } from '../../lib/art.ts';
import { count, suitName } from '../../lib/names.ts';
import type { FactionUi } from '../types.ts';
import { CultBoard } from './Board.tsx';
import { CultDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { CultStrip } from './Strip.tsx';
import { sentence } from './words.ts';

export const cult: FactionUi = {
  id: 'cult',
  name: 'Lizard Cult',
  color: 'yellow',
  figure: FIGURE,
  wooden: WOODEN,
  motif:
    'M0-9Q3.6-4.4 0 0Q-3.6-4.4 0-9ZM8.6-2.8Q5.4 2.1 0 0Q3.1-4.8 8.6-2.8ZM5.3 7.3Q-.3 5.7 0 0Q5.7 1.5 5.3 7.3ZM-5.3 7.3Q-5.7 1.5 0 0Q.3 5.7-5.3 7.3ZM-8.6-2.8Q-3.1-4.8 0 0Q-5.4 2.1-8.6-2.8Z',
  intro: {
    style:
      'You show cards instead of spending them, and plant gardens wherever you rule. What others discard decides where your followers can strike.',
    difficulty: 'Harder: fighting takes acolytes, and the others help to choose where',
  },
  pieces: {
    'garden-fox': { one: 'a fox garden', many: 'fox gardens', icon: printed('garden-fox') },
    'garden-rabbit': { one: 'a rabbit garden', many: 'rabbit gardens', icon: printed('garden-rabbit') },
    'garden-mouse': { one: 'a mouse garden', many: 'mouse gardens', icon: printed('garden-mouse') },
  },
  deciding: {
    'cult.followers': 'placing more warriors',
    'cult.corner': 'choosing where to start',
    'cult.garden': 'choosing the first garden',
    'cult.outcast': 'choosing the first Outcast',
    'cult.crusade': 'deciding whether to battle where they moved',
  },
  actions: {
    battle: 'Battle',
    move: 'Move',
    convert: 'Convert a warrior',
    sanctify: 'Sanctify a building',
    build: 'Build a garden',
    recruit: 'Recruit a warrior',
    ritual: 'Score a garden track',
    sacrifice: 'Sacrifice for an acolyte',
    craft: 'Craft a card',
    corner: 'Start',
    spread: 'Place a warrior',
    outcast: 'Choose the Outcast',
  },
  piles: { lostSouls: 'Lost Souls', revealed: 'revealed cards' },
  discards: 'lostSouls',
  reveals: 'revealed',
  intoPile: {
    lostSouls: { did: 'discarded', end: ' to the Lost Souls' },
    revealed: { did: 'revealed', end: '' },
  },
  boxed: { one: 'acolyte', many: 'acolytes', gone: 'spent' },
  warning: ({ action, points }) =>
    action === 'ritual' && points === 0
      ? 'This spends the card for 0 points: you have too few gardens of its suit.'
      : null,
  sentence,
  abilities: () => [
    { name: 'Pilgrims', text: 'The Cult rules every clearing with one of their gardens.' },
    { name: 'Revenge', text: 'Warriors they lose while defending become acolytes.' },
    { name: 'Hatred of Birds', text: 'Birds don’t stand for other suits in their rituals.' },
    { name: 'Fear of the Faithful', text: 'For each garden removed, they discard a random card.' },
  ],
  more: (summary) => {
    const { next } = summary as CultSummary;
    return [
      {
        name: 'The Lost Souls',
        text: `All discarded cards. The most common suit is the next Outcast${next.outcast ? `, as it stands ${suitName(next.outcast)}${next.hated ? ' (Hated)' : ''}` : ''}`,
      },
    ];
  },
  explains,
  parts,
  onMap,
  scores: [
    {
      what: 'A card, with 1 to 5 gardens of its suit',
      piece: { kind: 'building', name: 'garden-fox' },
      points: GARDENS_TRACK.points,
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'In Daylight, spend a card to score for your gardens of its suit, once a turn for each suit. The more gardens of the suit, the more points.',
      law: '10.5.3',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong, acolytes pay for battles, moves and conversions in clearings of the Outcast suit. In Daylight, each card you reveal builds, recruits, scores, or makes an acolyte. The cards come back in the Evening, except those that scored.',
      law: '10.5',
    },
    {
      title: 'Good to know',
      text: 'One garden is enough to rule its clearing, whoever else is there. But when a garden is removed, you lose a random card.',
      law: '10.2.4',
    },
  ],
  setup: {
    'cult.followers': 'They stand as evenly as possible in the clearings next to your homeland.',
    'cult.outcast':
      'Later, the suit that is discarded the most becomes the Outcast. Your battles, moves and conversions happen in its clearings.',
  },
  firstTurn: {
    daylight:
      'Click Build on your board, then a card of the suit of a clearing you rule. Recruit first where you need to rule. Your cards come back in the Evening.',
  },
  soon: {
    ritual: (_seat, options) => {
      const most = Math.max(...options.map((o) => o.points ?? 0));
      return most > 0
        ? `A card can score up to ${count(most, 'point')} now. It is spent, unlike the cards for other rituals.`
        : null;
    },
    build: 'The second garden of a suit scores points, and draws you 1 more card every Evening.',
    sacrifice: 'Two acolytes let you battle, move or convert in your next Birdsong. A bird card makes one.',
  },
  onBoard: ['outcast'],
  Board: CultBoard,
  Strip: CultStrip,
  Details: CultDetails,
};
