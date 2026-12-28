import { type DuchySummary, MINISTERS, SWAY } from '@root/engine';
import { printed } from '../../lib/art.ts';
import { join } from '../../lib/names.ts';
import type { FactionUi } from '../types.ts';
import { DuchyBoard } from './Board.tsx';
import { DuchyDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { CLAY, FIGURE, WOODEN } from './icons.ts';
import { DuchyStrip } from './Strip.tsx';
import { sentence } from './words.ts';

export const duchy: FactionUi = {
  id: 'duchy',
  name: 'Underground Duchy',
  color: 'rose',
  figure: FIGURE,
  wooden: WOODEN,
  ownClearing: { id: 'burrow', name: 'the Burrow' },
  motif: 'M-9 6V-5L-4 0L0-8L4 0L9-5V6Z',
  intro: {
    style:
      'You gather warriors in your Burrow and dig tunnels to surprise the others. Ministers you win over give you more to do every turn.',
    difficulty: 'Harder: many actions a turn, but a lost building costs a minister',
  },
  pieces: {
    citadel: { one: 'a citadel', many: 'citadels', icon: printed('citadel') },
    market: { one: 'a market', many: 'markets', icon: printed('market') },
    tunnel: { one: 'a tunnel', many: 'tunnels', icon: printed('tunnel'), tile: CLAY },
  },
  deciding: {
    'duchy.followers': 'placing more warriors',
    'duchy.corner': 'choosing where to surface',
    'duchy.minister': 'acting with a minister',
    'duchy.mayor': 'choosing whom the Mayor stands in for',
    'duchy.again': 'deciding on a second action of the Brigadier',
    'duchy.failure': 'choosing which minister to lose',
  },
  actions: {
    build: 'Build',
    recruit: 'Recruit a warrior',
    move: 'Move',
    battle: 'Battle',
    dig: 'Dig a tunnel',
    minister: 'Act with a minister',
    sway: 'Sway a minister',
    bank: 'Spend cards for points',
    craft: 'Craft a card',
    corner: 'Start',
    spread: 'Place a warrior',
    lose: 'Lose a minister',
  },
  piles: { revealed: 'revealed cards' },
  reveals: 'revealed',
  intoPile: { revealed: { did: 'revealed', end: '' } },
  sentence,
  spreads: { sway: (n) => `reveal ${n} cards` },
  abilities: () => [
    {
      name: 'The Burrow',
      text: 'Only the Duchy can enter it, and they always rule it. It is next to every clearing with a tunnel.',
    },
    {
      name: 'Price of Failure',
      text: 'When any of their buildings are removed, their highest swayed minister leaves, that crown is out of the game, and they discard a random card.',
    },
  ],
  more: (summary) => {
    const { atRisk } = summary as DuchySummary;
    return atRisk.length > 0
      ? [
          {
            name: 'Next to leave',
            text: `${join(atRisk.map((id) => MINISTERS[id].name))}${atRisk.length > 1 ? ' (one of them)' : ''}, if a building is removed`,
          },
        ]
      : [];
  },
  explains,
  parts,
  onMap,
  scores: [
    {
      what: 'Swaying a squire, a noble or a lord',
      points: [SWAY.squire.points, SWAY.noble.points, SWAY.lord.points],
    },
    {
      what: 'The Earl of Stone, every turn, with 1 to 3 citadels',
      piece: { kind: 'building', name: 'citadel' },
      points: [1, 2, 3],
    },
    {
      what: 'The Baron of Dirt, every turn, with 1 to 3 markets',
      piece: { kind: 'building', name: 'market' },
      points: [1, 2, 3],
    },
    {
      what: 'The Duchess of Mud, every turn, with all 3 tunnels',
      piece: { kind: 'token', name: 'tunnel' },
      points: [2],
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Swaying a minister scores once, 1 to 3 points by rank. Once swayed, the three lords and the Banker can score every turn.',
      law: '12.5.3',
    },
    {
      title: 'Your turn',
      text: 'New warriors come up in the Burrow. In Daylight you take 2 actions, then each minister you have swayed acts once, then you may sway another by revealing cards. The cards come back in the Evening, except birds.',
      law: '12.5',
    },
    {
      title: 'Good to know',
      text: 'The Burrow is next to every clearing with a tunnel, so your warriors can come up anywhere. Guard your buildings: when one is removed, your highest minister leaves for good.',
      law: '12.2.3',
    },
  ],
  setup: {
    'duchy.followers': 'They stand as evenly as possible in the clearings next to your homeland.',
    'duchy.corner':
      'You start there with 2 warriors and a tunnel, and with more warriors in the clearings next to it.',
  },
  firstTurn: {
    daylight:
      'Build early: a market draws you 1 more card every Evening, and a citadel brings more warriors. Then sway a squire by clicking one on your board.',
  },
  soon: {
    dig: 'Digging spends the card, but brings up to 4 warriors from the Burrow to any clearing of its suit.',
    sway: 'Each card you reveal needs a different clearing of its suit with your pieces. Spread out to sway nobles and lords.',
    build: 'Leave warriors with your buildings. Losing one costs you a minister.',
  },
  onBoard: ['minister', 'sway', 'lose'],
  Board: DuchyBoard,
  Strip: DuchyStrip,
  Details: DuchyDetails,
};
