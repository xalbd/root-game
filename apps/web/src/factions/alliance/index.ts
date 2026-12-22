import type { AllianceSummary } from '@root/engine';
import { SHAPES } from '../shapes.ts';
import type { FactionUi } from '../types.ts';
import { AllianceDetails } from './Details.tsx';
import { HOUSE, PAW, VEINS } from './icons.ts';
import { AllianceStrip } from './Strip.tsx';
import { sentence } from './words.ts';

const supporters = (n: number) =>
  `choose which ${n === 1 ? 'supporter to spend' : `${n} supporters to spend`}`;

export const alliance: FactionUi = {
  id: 'alliance',
  name: 'Woodland Alliance',
  color: 'green',
  shape: SHAPES.leaf,
  emblem: VEINS,
  intro: {
    style:
      'You start with nothing on the map. Collect supporters, spread sympathy from clearing to clearing, then rise up in revolt and take them over.',
    difficulty: 'Harder: slow to start, and works in its own way',
  },
  pieces: {
    sympathy: { one: 'a sympathy token', many: 'sympathy tokens', icon: PAW },
    'base-fox': { one: 'the fox base', many: 'fox bases', icon: HOUSE, suit: 'fox' },
    'base-rabbit': { one: 'the rabbit base', many: 'rabbit bases', icon: HOUSE, suit: 'rabbit' },
    'base-mouse': { one: 'the mouse base', many: 'mouse bases', icon: HOUSE, suit: 'mouse' },
  },
  deciding: {
    'alliance.outrage': 'paying for Outrage',
    'alliance.supporters': 'discarding supporters',
  },
  actions: {
    revolt: 'Revolt',
    spread: 'Spread sympathy',
    craft: 'Craft a card',
    mobilize: 'Mobilize a supporter',
    train: 'Train an officer',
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
        return 'This removes everything your enemies have there.';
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
  Strip: AllianceStrip,
  Details: AllianceDetails,
};
