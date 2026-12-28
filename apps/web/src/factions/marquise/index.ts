import { MARQUISE_TRACKS, type MarquiseSummary } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { MarquiseBoard } from './Board.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { MarquiseDetails, MarquiseStrip } from './Panel.tsx';

export const marquise: FactionUi = {
  id: 'marquise',
  name: 'Marquise de Cat',
  color: 'orange',
  figure: FIGURE,
  wooden: WOODEN,
  hasBack: true,
  intro: {
    style:
      'You start with warriors almost everywhere. Turn wood into buildings for points, and keep the paths between them safe.',
    difficulty: 'Good for a first game',
  },
  pieces: {
    keep: { one: 'the keep', many: 'keeps', icon: printed('keep'), takesCardFor: 'heal' },
    wood: { one: '1 wood', many: 'wood', icon: printed('wood') },
    sawmill: { one: 'a sawmill', many: 'sawmills', icon: printed('sawmill') },
    workshop: { one: 'a workshop', many: 'workshops', icon: printed('workshop') },
    recruiter: { one: 'a recruiter', many: 'recruiters', icon: printed('recruiter') },
  },
  deciding: {
    'marquise.homeland': 'choosing their homelands',
    'marquise.keep': 'choosing where the keep goes',
    'marquise.buildings': 'placing their first buildings',
    'marquise.wood': 'choosing where the wood goes',
    'marquise.march': 'marching',
    'marquise.hospitals': 'deciding whether to use Field Hospitals',
  },
  actions: {
    craft: 'Craft a card',
    battle: 'Battle',
    move: 'March',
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
  abilities: (summary, settingUp) =>
    settingUp || (summary as MarquiseSummary).keep
      ? [
          { name: 'The Keep', text: 'Only the Marquise can place pieces in the clearing with the keep.' },
          {
            name: 'Field Hospitals',
            text: 'When Marquise warriors are removed, they may spend a card matching the clearing to place those warriors in the clearing with the keep.',
          },
        ]
      : [{ name: 'The keep is gone', text: "Field Hospitals can't be used any more" }],
  explains,
  parts,
  onMap,
  scores: (['sawmill', 'workshop', 'recruiter'] as const).map((name) => ({
    what: { sawmill: 'Sawmills', workshop: 'Workshops', recruiter: 'Recruiters' }[name],
    piece: { kind: 'building', name },
    points: MARQUISE_TRACKS.points[name],
  })),
  basics: [
    {
      title: 'Points',
      text: 'Build. Buildings score when you place them, and later ones of a kind score more.',
      law: '6.5.4',
    },
    {
      title: 'Your turn',
      text: 'Sawmills make wood in Birdsong. In Daylight, craft first. Then take up to three actions: battle, march, recruit, build or overwork. Each bird card you spend gives one more.',
      law: '6.5',
    },
    {
      title: 'Good to know',
      text: 'Wood can only reach a building site through clearings you rule, so losing one in between can cut it off.',
      law: '6.5.4',
    },
  ],
  setup: {
    'marquise.homeland': 'Your three buildings go there, one in each, and your keep in one of them.',
    'marquise.keep': 'Nobody else can place pieces in the clearing with your keep.',
    'marquise.buildings':
      'A sawmill makes wood every turn, a workshop crafts cards, and a recruiter is where new warriors arrive.',
  },
  soon: {
    build:
      'Wood has to reach a new building through clearings you rule. Later buildings of a kind cost more wood and score more.',
  },
  firstTurn: {
    daylight:
      'Click warriors on the map to march or battle with them, or an action on your board. Buildings score points and are paid with wood, so a sawmill is a good start.',
    'marquise.march': 'A March has two moves, by the same warriors or others.',
  },
  Board: MarquiseBoard,
  onBoard: ['recruit'],
  Strip: MarquiseStrip,
  Details: MarquiseDetails,
};
