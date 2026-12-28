import { RELICS, type Relic, WAYSTATIONS } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi, PieceLook } from '../types.ts';
import { KeepersBoard } from './Board.tsx';
import { KeepersDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { KeepersStrip } from './Strip.tsx';
import { notable, RELIC_NAMES, SLOTS, sentence } from './words.ts';

const VALUES = [1, 2, 3];
/** One relic looks different once its value shows. */
const relicLooks = (relic: Relic): [string, PieceLook][] => {
  const { one, many } = RELIC_NAMES[relic];
  const icon = printed(relic);
  return [
    [relic, { one, many, icon, sort: 'relic' }],
    ...VALUES.map((value): [string, PieceLook] => [
      `${relic}-${value}`,
      { one: `${one} worth ${value}`, many: `${many} worth ${value}`, icon, value, sort: 'relic' },
    ]),
  ];
};
const wayLook = (up: Relic, down: Relic): [string, PieceLook] => {
  const { many } = RELIC_NAMES[up];
  return [
    `way-${up}-${down}`,
    {
      one: `a waystation for ${many}`,
      many: `waystations for ${many}`,
      icon: printed(`way-${up}-${down}`),
      detail: `${RELIC_NAMES[down].many} on the other side`,
      sort: 'waystation',
    },
  ];
};

export const keepers: FactionUi = {
  id: 'keepers',
  name: 'Keepers in Iron',
  color: 'steel',
  figure: FIGURE,
  wooden: WOODEN,
  hasBack: true,
  intro: {
    style:
      'You are knights in search of lost relics. Dig them out of the forests, carry them to your waystations, and keep your Retinue together.',
    difficulty: 'Medium: hard to beat in battle, but you have to plan ahead',
  },
  pieces: Object.fromEntries([
    ...RELICS.flatMap(relicLooks),
    ...WAYSTATIONS.flatMap(([a, b]) => [wayLook(a, b), wayLook(b, a)]),
  ]),
  deciding: {
    'keepers.corner': 'choosing where to start',
    'keepers.edge': 'choosing where to place more warriors',
    'keepers.delve': 'deciding whether to delve',
    'keepers.recover': 'deciding whether to recover another relic',
    'keepers.carry': 'deciding which relics to carry along',
    'keepers.trophy': 'choosing a forest for a relic',
    'keepers.gather': 'gathering their Retinue',
  },
  actions: {
    encamp: 'Encamp',
    decamp: 'Decamp',
    recruit: 'Recruit',
    craft: 'Craft a card',
    move: 'Move',
    battle: 'Battle',
    delve: 'Delve',
    recover: 'Recover',
    addToRetinue: 'Add a card to your Retinue',
    shiftRetinue: 'Shift a card in your Retinue',
    corner: 'Start',
    carry: 'Carry relics along',
    placeRelic: 'Place the relic',
  },
  spreads: { carry: (n) => `choose ${n === 1 ? 'a relic' : `up to ${n} relics`} to carry along` },
  piles: {
    move: `${SLOTS.move.name} column`,
    delve: `${SLOTS.delve.name} column`,
    recover: `${SLOTS.recover.name} column`,
  },
  sentence,
  notable,
  abilities: () => [
    {
      name: 'Devout Knights',
      text: 'In battle, with a relic and a warrior, they ignore the first hit they take. Each warrior who moves can take a relic along.',
    },
    {
      name: 'Prized Trophies',
      text: 'An enemy who removes a relic puts it into any forest, value face up, and scores 1 point more.',
    },
  ],
  explains,
  parts,
  onMap,
  onBoard: ['encamp', 'decamp', 'recruit', 'shiftRetinue'],
  scores: [
    { what: 'Recovering a relic, by what it is worth', points: [1, 2, 3] },
    { what: 'One relic of each type, for every set', points: [2] },
  ],
  basics: [
    {
      title: 'Points',
      text: 'You score for the relics you recover: 1 to 3 points each, and 2 more for every set of a figure, a tablet and jewelry.',
      law: '15.5.2.3',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong you swap warriors and waystations, and recruit. In Daylight every card of your Retinue acts once, from left to right: move, then battle and delve, then move or recover. In the Evening you add cards to your Retinue.',
      law: '15.5.2',
    },
    {
      title: 'Good to know',
      text: 'The more clearings you rule around a forest, the safer you delve there. A clearing with 4 or more of your warriors loses one every Evening. Warriors beside a relic ignore the first hit in battle.',
      law: '15.6.1',
    },
  ],
  setup: {
    'keepers.corner': 'You start there with 4 warriors, and with 4 more in a clearing next to it.',
    'keepers.edge': 'It is at the edge of the map, next to where you just placed 4.',
  },
  firstTurn: {
    birdsong:
      'Encamp with a waystation. The side that is up says which relics you can recover there, so look at the forests nearby.',
    daylight:
      'Your three Faithful Retainers act from left to right. Move next to a forest, then delve a relic from it where you rule.',
    'keepers.gather':
      'Add cards of suits you can use. Each will act every turn, so more cards mean longer turns.',
  },
  soon: {
    delve: 'Rule clearings around the forest first. Then you keep the card even if the relic is worth 3.',
    recover: 'You need a waystation that shows the same type in the clearing with the relic.',
    encamp: 'Each waystation on the map lets you draw 1 more card.',
  },
  Board: KeepersBoard,
  Strip: KeepersStrip,
  Details: KeepersDetails,
};
