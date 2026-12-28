import type { FactionUi } from '../types.ts';
import { CouncilBoard } from './Board.tsx';
import { CouncilDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { CLOSED_TENT, FIGURE, OPEN_TENT, WOODEN } from './icons.ts';
import { CouncilStrip } from './Strip.tsx';
import { kept, sentence } from './words.ts';

export const council: FactionUi = {
  id: 'council',
  name: 'Twilight Council',
  color: 'brown',
  figure: FIGURE,
  wooden: WOODEN,
  motif: 'M0-8L9-1L7-1V7H-7V-1H-9ZM0-3L-4 7H4Z',
  intro: {
    style:
      'You keep the peace. Gather the others in assemblies, defend them, and score for their buildings and tokens where you govern.',
    difficulty: 'Harder: you score from what the others build, so you need them to stay',
  },
  pieces: {
    assembly: {
      one: 'a closed assembly',
      many: 'closed assemblies',
      icon: CLOSED_TENT,
      sort: 'assembly',
    },
    governing: {
      one: 'a governing assembly',
      many: 'governing assemblies',
      icon: OPEN_TENT,
      tile: '#c98a1b', // so that everyone sees at a glance where they can't build
      sort: 'assembly',
    },
  },
  deciding: {
    'council.corner': 'choosing where to start',
    'council.second': 'choosing where to place more warriors',
    'council.act': 'choosing what to do with a card',
    'council.loyalists': 'deciding whether to place Loyalists',
    'council.convene': 'taking back their revealed cards',
    'council.returned': 'choosing what to do at an assembly',
    'council.empowered': 'choosing between a point and Loyalists',
    'council.adjourn': 'deciding whether to remove assemblies',
    'council.entreated': 'choosing what they get for a closed assembly',
    'council.plea': 'deciding whether to entreat the Council',
  },
  actions: {
    reveal: 'Reveal a card',
    move: 'Move',
    recruit: 'Recruit a warrior',
    battle: 'Battle',
    assemble: 'Assemble',
    placeLoyalists: 'Place Loyalists',
    gainLoyalist: 'Gain a Loyalist',
    releaseLoyalist: 'Return a Loyalist to your supply',
    return: 'Take back a card',
    banish: 'Banish',
    agitate: 'Agitate',
    empower: 'Empower',
    craft: 'Craft a card',
    draw: 'Draw instead of crafting',
    score: 'Score 1 point',
    remove: 'Remove an assembly',
    corner: 'Start',
  },
  piles: { revealed: 'revealed cards' },
  reveals: 'revealed',
  intoPile: { revealed: { did: 'revealed', end: '' } },
  forOthers: {
    entreat: {
      name: 'Entreat the Council',
      text: 'An assembly closes, so you can craft, build and so on there again. The Council gains a Loyalist or places Loyalists there.',
    },
  },
  boxed: { one: 'Loyalist', many: 'Loyalists' },
  sentence,
  kept,
  notable: () => null,
  abilities: () => [
    {
      name: 'Governors',
      text: 'Governing assemblies (open tents) govern their clearing: enemies can’t craft with, place, take, turn over or remove pieces there, except in battle.',
    },
    {
      name: 'Peacekeepers',
      text: 'In battles between others at an assembly, the Council’s warriors defend too, and take hits last. Not for the Vagabond.',
    },
    {
      name: 'Entreating',
      text: 'In their turn, an enemy may have an assembly closed. The Council may then gain 1 Loyalist, or place any of them there.',
    },
  ],
  explains,
  parts,
  onMap,
  // With a card that is chosen already, so what is left to choose is an action.
  onBoard: [
    'return',
    'releaseLoyalist',
    'gainLoyalist',
    'score',
    'draw',
    'move',
    'recruit',
    'battle',
    'assemble',
    'banish',
    'agitate',
    'empower',
  ],
  scores: [
    {
      what: 'Governing 1 to 6 clearings where others have buildings or tokens, every turn',
      piece: { kind: 'token', name: 'governing' },
      points: [1, 2, 2, 3, 4, 4],
    },
    { what: 'Empowering an assembly with a bird card, if you still rule there', points: [1] },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Every Evening you score for governing assemblies in clearings where others have buildings or tokens: 1 point for one, 2 for two or three, 3 for four, 4 for five or six.',
      law: '17.6.4',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong you reveal cards to move, recruit, battle and assemble in clearings of their suits. In the Evening they come back one by one, and each can banish, agitate or empower at an assembly. Then you craft or draw, and assemblies you rule begin to govern.',
      law: '17.4',
    },
    {
      title: 'Good to know',
      text: "Where you govern, the others can't craft, build or recruit until they entreat you to close the assembly. Then you place Loyalists there or gain one.",
      law: '17.2.4',
    },
  ],
  setup: {
    'council.corner': 'You start there with 4 warriors.',
    'council.second': 'You place 2 warriors there. It can be anywhere on the map.',
  },
  firstTurn: {
    birdsong:
      'Assemble where you rule and somebody has a building or token. Then the card comes back, and the assembly governs from this Evening on.',
    'council.convene':
      'Each card can still do something at an assembly of its suit. A bird can score a point at one you rule.',
  },
  soon: {
    reveal: 'An assembly closes in Daylight if somebody else rules there, so keep enough warriors with it.',
    agitate: 'Agitating makes an assembly govern even where you do not rule.',
  },
  Board: CouncilBoard,
  Strip: CouncilStrip,
  Details: CouncilDetails,
};
