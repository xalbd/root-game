import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { DiasporaBoard } from './Board.tsx';
import { DiasporaDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { DiasporaStrip } from './Strip.tsx';

export const diaspora: FactionUi = {
  id: 'diaspora',
  name: 'Lilypad Diaspora',
  color: 'moss',
  figure: FIGURE,
  wooden: WOODEN,
  // A lily pad.
  motif: 'M0 0L8-3A8.5 6 0 1 1 3-5.6Z',
  intro: {
    style:
      'You settle in the Woodland. Peaceful enclaves score and craft, Militant ones raise warriors but drag you into battles.',
    difficulty: 'Harder: attacks turn your scoring enclaves into fighting ones',
  },
  pieces: {
    peaceful: {
      one: 'a Peaceful enclave',
      many: 'Peaceful enclaves',
      icon: printed('peaceful'),
      sort: 'enclave',
    },
    militant: {
      one: 'a Militant enclave',
      many: 'Militant enclaves',
      icon: printed('militant'),
      sort: 'enclave',
    },
  },
  deciding: {
    'diaspora.home': 'choosing where to start',
    'diaspora.muster': 'choosing where warriors go',
    'diaspora.retaliate': 'battling at their Militant enclaves',
    'diaspora.negotiate': 'choosing a card to give for peace',
  },
  actions: {
    start: 'Start',
    rally: 'Rally',
    reconcile: 'Reconcile',
    move: 'Move',
    battle: 'Battle',
    settle: 'Place a Peaceful enclave',
    provoke: 'Provoke',
    craft: 'Craft a card',
    integrate: 'Integrate',
    place: 'Place warriors',
  },
  piles: {},
  forOthers: {
    negotiate: {
      name: 'Negotiate with the Diaspora',
      text: 'A Militant enclave where you have pieces turns Peaceful, so its clearing has its own suit again. If somebody else rules there, you give them a card.',
    },
  },
  sentence: () => null,
  abilities: () => [
    { name: 'Swimmers', text: 'Rivers are paths, whoever rules.' },
    {
      name: 'Fears Come to Pass',
      text: 'After an enemy battles them at a Peaceful enclave or removes one, all Peaceful enclaves with that enemy’s pieces turn Militant and get a warrior.',
    },
    {
      name: 'Negotiations',
      text: 'Once in their turn, an enemy at a Militant enclave may turn it Peaceful. If another player rules there, that player gets a card from them.',
    },
  ],
  explains,
  parts,
  onMap,
  onBoard: ['rally'],
  scores: [
    {
      what: 'Spending a card, once a turn: a point for each Peaceful enclave in clearings of its suit',
      points: [1, 2, 3, 4],
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Every Evening you can spend one card to score a point for each Peaceful enclave in clearings of its suit. Frog cards score nothing.',
      law: '16.6.2',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong you craft, and then rally warriors at Militant enclaves or turn some Peaceful. In Daylight you settle or provoke, three times in all. In the Evening you must battle at Militant enclaves before you score and draw.',
      law: '16.4',
    },
    {
      title: 'Good to know',
      text: 'Whoever attacks you at a Peaceful enclave turns every Peaceful one where they have pieces, each with a new warrior. A Peaceful enclave adds the frog suit to its clearing, and a Militant one replaces the suit with it.',
      law: '16.2.5',
    },
    {
      title: 'Frog cards',
      text: 'They go to the Pond when they are discarded. Whoever draws may take the first card from there. Their back is different, so everybody sees who holds them.',
      law: '16.2.3',
    },
  ],
  setup: {
    'diaspora.home': 'It is on the river, along which you can always move.',
  },
  firstTurn: {
    birdsong: 'You have no Militant enclave yet, so there is nothing to rally.',
    daylight:
      'Move into a clearing that you will rule and place a Peaceful enclave there. Provoking brings a warrior to every Militant enclave, but costs a random card.',
    evening: 'Spend a card that matches a clearing with a Peaceful enclave.',
  },
  soon: {
    provoke: 'Provoke early: every Militant enclave gets a warrior each time.',
    integrate: 'Several Peaceful enclaves in clearings of one suit score together with a single card.',
  },
  Board: DiasporaBoard,
  Strip: DiasporaStrip,
  Details: DiasporaDetails,
};
