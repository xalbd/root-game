import type { MarquiseSummary } from '@root/engine';
import { SHAPES } from '../shapes.ts';
import type { FactionUi } from '../types.ts';
import { ANVIL, CAT_FACE, FLAG, LOG, SAW, TOWER } from './icons.ts';
import { MarquiseDetails, MarquiseStrip } from './Panel.tsx';

export const marquise: FactionUi = {
  id: 'marquise',
  name: 'Marquise de Cat',
  color: 'orange',
  shape: SHAPES.cat,
  emblem: CAT_FACE,
  intro: {
    style:
      'You start with warriors almost everywhere. Turn wood into buildings for points, and keep the paths between them safe.',
    difficulty: 'Good for a first game',
  },
  pieces: {
    keep: { one: 'the keep', many: 'keeps', icon: TOWER },
    wood: { one: '1 wood', many: 'wood', icon: LOG },
    sawmill: { one: 'a sawmill', many: 'sawmills', icon: SAW },
    workshop: { one: 'a workshop', many: 'workshops', icon: ANVIL },
    recruiter: { one: 'a recruiter', many: 'recruiters', icon: FLAG },
  },
  deciding: {
    'marquise.keep': 'choosing where the keep goes',
    'marquise.buildings': 'placing their first buildings',
    'marquise.wood': 'choosing where the wood goes',
    'marquise.march': 'marching',
    'marquise.hospitals': 'deciding whether to use Field Hospitals',
  },
  actions: {
    craft: 'Craft a card',
    move: 'March',
    battle: 'Battle',
    recruit: 'Recruit',
    build: 'Build',
    overwork: 'Overwork',
    extraAction: 'Spend a bird card for an extra action',
    placeBuilding: 'Place a building',
    placeKeep: 'Place the keep',
    placeWood: 'Place wood',
    heal: 'Use Field Hospitals',
  },
  spreads: {
    build: (n) => `choose which ${n} wood to use`,
    recruit: (n) => `choose where ${n === 1 ? '1 warrior goes' : `${n} warriors go`}`,
    placeWood: (n) => `choose where ${n} wood goes`,
  },
  piles: {},
  warning(option, { summary }) {
    const left = (summary as MarquiseSummary).turn?.actionsLeft ?? 0;
    if (option.action !== 'end' || left === 0) return null;
    return `You have ${left === 1 ? 'an action' : `${left} actions`} left. Ending your turn draws cards, so it can't simply be undone.`;
  },
  sentence: () => null,
  Strip: MarquiseStrip,
  Details: MarquiseDetails,
};
