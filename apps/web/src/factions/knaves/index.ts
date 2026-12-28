import { CAPTAIN_IDS, CAPTAINS, isCaptain, type KnavesSummary } from '@root/engine';
import { printed } from '../../lib/art.ts';
import { count } from '../../lib/names.ts';
import type { FactionUi, PieceLook } from '../types.ts';
import { KnavesBoard } from './Board.tsx';
import { KnavesDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { CAPTAIN_PIECES, FIGURE, WOODEN } from './icons.ts';
import { KnavesStrip } from './Strip.tsx';
import { CAPTAIN_WORDS, sentence } from './words.ts';

export const knaves: FactionUi = {
  id: 'knaves',
  name: 'Knaves of the Deepwood',
  color: 'black',
  figure: FIGURE,
  wooden: WOODEN,
  champions: CAPTAIN_PIECES,
  roams: true,
  // The quatrefoil on the backs of their cards.
  motif:
    'M0-8.5Q4.5-4.5 0 0Q-4.5-4.5 0-8.5ZM0 8.5Q4.5 4.5 0 0Q-4.5 4.5 0 8.5ZM-8.5 0Q-4.5-4.5 0 0Q-4.5 4.5-8.5 0ZM8.5 0Q4.5-4.5 0 0Q4.5 4.5 8.5 0Z',
  intro: {
    style:
      'Three Captains and a rowdy crew hide in the forests. Raid clearings for acclaim and drag prisoners into the woods.',
    difficulty: 'Medium: many tricks, but every Captain and item needs a rest',
  },
  pieces: {
    warrior: { one: '1 Skunk', many: 'Skunks', icon: '' },
    acclaim: { one: 'acclaim', many: 'acclaim', icon: printed('acclaim') },
    ...Object.fromEntries(
      CAPTAIN_IDS.map((id): [string, PieceLook] => {
        const one = `the ${CAPTAINS[id].name}`;
        return [id, { one, many: one, icon: '' }];
      }),
    ),
  },
  deciding: {
    'knaves.captain': 'choosing their Captains',
    'knaves.forest': 'choosing a forest for a Captain',
    'knaves.dash': 'deciding whether to dash on',
    'knaves.charge': 'choosing whom to fight',
    'knaves.serve': 'crafting with their acclaim',
    'knaves.thief': 'deciding whether to move the Thief',
    'knaves.away': 'deciding whether to get away',
    'knaves.trick': 'choosing what to flip an item for',
    'knaves.flight': 'choosing where a Skunk runs',
    'knaves.release': 'deciding which prisoners go free',
    'knaves.tie': 'choosing who may free prisoners',
  },
  actions: {
    ready: 'Ready a Captain',
    move: 'Move',
    battle: 'Battle',
    filch: 'Filch',
    dash: 'Dash',
    assault: 'Assault',
    skirmish: 'Skirmish',
    nab: 'Nab',
    revel: 'Revel',
    gift: 'Gift',
    serve: 'Serve',
    trick: 'Flip another item',
    craft: 'Craft a card',
    protect: 'Protect the weak',
    chooseCaptain: 'Choose a Captain',
    placeCaptain: 'Place a Captain',
    release: 'Choose who frees prisoners',
  },
  spreads: { trick: (n) => `choose which ${count(n, 'item')} to flip` },
  piles: {},
  usesItems: true,
  sentence,
  warning({ action }, { summary }) {
    const { day, captains, acting } = summary as KnavesSummary;
    const isThere = captains.some((x) => x.captain === acting && x.at);
    if (action !== 'end' || !day?.left || !isThere) return null;
    return `Your Captain can still take ${count(day.left, 'action')}.`;
  },
  variant(summary) {
    const { acting } = summary as KnavesSummary;
    return acting && CAPTAINS[acting].name;
  },
  abilities(summary) {
    const { acting } = summary as KnavesSummary;
    const always = [
      { name: 'Deepwood Runners', text: 'Captains and Skunks move in and out of forests, whoever rules.' },
      {
        name: 'Follow Me',
        text: 'Skunks may go along with a Captain, and are hit first.',
      },
      {
        name: 'Have at Thee',
        text: 'When a Captain attacks, 1 warrior they hit goes into a forest next to it as a prisoner. The acting Captain then leaves acclaim there.',
      },
      {
        name: 'Run Away',
        text: 'An enemy who removes acclaim puts a Skunk into a forest next to it.',
      },
    ];
    return acting
      ? [{ name: CAPTAINS[acting].name, text: `${CAPTAIN_WORDS[acting].short}.`, isOnBoard: true }, ...always]
      : always;
  },
  explains,
  parts,
  onMap,
  onBoard: ['chooseCaptain', 'ready', 'trick'],
  scores: [
    { what: 'Every 2 prisoners in the forests, every Evening', points: [1, 2, 3, 4] },
    {
      what: 'Every 2 acclaim on the map, every Evening',
      piece: { kind: 'token', name: 'acclaim' },
      points: [1, 2, 3, 4],
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Every Evening you score a point for every 2 prisoners in the forests and one for every 2 acclaim on the map. When somebody removes acclaim, a Skunk turns up in a forest.',
      law: '18.6.1',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong you ready one of three Captains. In Daylight that Captain takes four actions: move, battle, filch, or flip an item for something special. Then they rest until all three have acted.',
      law: '18.4',
    },
    {
      title: 'Good to know',
      text: 'When you attack, one warrior you hit is dragged into a forest instead of being removed. Once all your Captains have rested, whoever has the most prisoners can free those around one clearing.',
      law: '18.2.6',
    },
  ],
  dealtBeside: { card: (id) => `captain-${id}`, name: (id) => (isCaptain(id) ? CAPTAINS[id].name : id) },
  setup: {
    'knaves.captain':
      'Each item is for an action of its own, so three Captains with different items can do the most.',
    'knaves.forest': 'Next to clearings where the others have warriors, they can attack at once.',
  },
  firstTurn: {
    birdsong: 'Each of them acts once before the first may act again.',
    daylight:
      'Skirmish or move out of the forest into a clearing with an enemy, and battle there for acclaim.',
    evening: 'Spend a card that matches a clearing with acclaim to place a Skunk that guards it.',
  },
  soon: {
    filch: 'Whoever has crafted items keeps them where your Captain can take one.',
    serve: 'With acclaim in several clearings of one suit, a Serve can craft with all of it.',
  },
  Board: KnavesBoard,
  Strip: KnavesStrip,
  Details: KnavesDetails,
};
