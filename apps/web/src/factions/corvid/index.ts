import type { CorvidEvent, CorvidSummary } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { CorvidBoard } from './Board.tsx';
import { CorvidDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { BACK, FACE, FIGURE, WOODEN } from './icons.ts';
import { CorvidStrip } from './Strip.tsx';
import { aPlot, sentence } from './words.ts';

export const corvid: FactionUi = {
  id: 'corvid',
  name: 'Corvid Conspiracy',
  color: 'plum',
  figure: FIGURE,
  wooden: WOODEN,
  motif: 'M8-9Q9-2 2 3Q-3 6-6 5L-9 9M7-7L-6 5M2-2V3M-2 1V5',
  intro: {
    style:
      'You hide plots all over the Woodland and turn them up for more and more points. The others have to guess which one is the bomb.',
    difficulty: 'Harder: few warriors, and everything rests on bluffing',
  },
  pieces: {
    plot: { one: 'a plot', many: 'plots', icon: printed('plot'), tile: BACK },
    bomb: { one: 'a bomb', many: 'bombs', icon: printed('bomb'), tile: FACE, sort: 'plot' },
    snare: { one: 'a snare', many: 'snares', icon: printed('snare'), tile: FACE, sort: 'plot' },
    extortion: {
      one: 'an extortion',
      many: 'extortions',
      icon: printed('extortion'),
      tile: FACE,
      sort: 'plot',
    },
    raid: { one: 'a raid', many: 'raids', icon: printed('raid'), tile: FACE, sort: 'plot' },
  },
  deciding: {
    'corvid.homeland': 'choosing where to start',
    'corvid.firstPlot': 'choosing a plot',
    'corvid.scatter': 'placing their first warriors',
    'corvid.muster': 'choosing where to place warriors',
    'corvid.expose': 'guessing what a plot is',
  },
  actions: {
    craft: 'Craft a card',
    flip: 'Flip a plot',
    recruit: 'Recruit',
    plot: 'Place a plot',
    move: 'Move',
    battle: 'Battle',
    trick: 'Swap two plots',
    scatter: 'Place a warrior',
    muster: 'Place warriors',
  },
  spreads: { muster: (n) => `choose where to place ${n === 1 ? 'a warrior' : `${n} warriors`}` },
  forOthers: {
    expose: {
      name: 'Guess a plot',
      text: 'Show a card that matches the clearing. If you are right, the plot is gone and you score a point. If not, they keep the card.',
    },
  },
  piles: {},
  sentence,
  notable: (e) =>
    e.type === 'flipped' ? `Flipped ${aPlot((e as CorvidEvent & { type: 'flipped' }).plot)}` : null,
  warning({ action }, { summary }) {
    const { actionsLeft } = summary as CorvidSummary;
    if (action !== 'end' || !actionsLeft) return null;
    return `You have ${actionsLeft === 1 ? 'an action' : `${actionsLeft} actions`} left.`;
  },
  abilities: () => [
    { name: 'Nimble', text: 'The Corvids move whoever rules.' },
    { name: 'Embedded Agents', text: 'When defending at a plot that is face down, they deal 1 more hit.' },
    {
      name: 'Exposure',
      text: 'In their turn, before they draw, an enemy with pieces at a plot that is face down may show a matching card and guess it. If they are right, it is removed without its effect. If not, they give the card away.',
    },
  ],
  explains,
  parts,
  onMap,
  scores: [{ what: 'Flipping a plot, by how many are then face up', points: [1, 2, 3, 4] }],
  basics: [
    {
      title: 'Points',
      text: 'Each time you flip a plot, you score 1 point for every face-up plot on the map. So plots that stay on the map are worth more every time.',
      law: '13.4.2',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong you craft, flip plots where you have a warrior, and spend a card to recruit in every clearing of its suit. In Daylight you take 3 actions. In the Evening you draw, or take one more action instead.',
      law: '13.4',
    },
    {
      title: 'Good to know',
      text: 'On their turns, the others can guess a hidden plot where they have pieces, by showing a matching card. A right guess removes it for a point, and a wrong one gives you the card. If they attack you there instead, a hidden plot deals 1 more hit.',
      law: '13.2.4',
    },
  ],
  setup: {
    'corvid.homeland': 'You start there with a warrior and a plot that only you know.',
    'corvid.firstPlot': 'The others see that there is a plot, but not which one.',
    'corvid.scatter':
      'You start with 1 warrior in a clearing of each suit. You can move from there whoever rules.',
  },
  firstTurn: {
    birdsong: 'Recruit first: a card places a warrior in all four clearings of its suit.',
    daylight:
      'Place a plot where you have 2 warriors, so that one stays to flip it next turn. Or gather some first.',
  },
  soon: {
    plot: 'Placing a second plot in the same turn takes 2 warriors, a third one 3.',
    flip: 'Leave a warrior with every plot you want to flip. The more are face up, the more the next one scores.',
    trick: 'If someone seems to know what a plot is, swap it with another one.',
  },
  Board: CorvidBoard,
  Strip: CorvidStrip,
  Details: CorvidDetails,
};
