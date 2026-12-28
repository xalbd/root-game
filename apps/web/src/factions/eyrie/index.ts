import { type EyrieSummary, ROOSTS_TRACK } from '@root/engine';
import { printed } from '../../lib/art.ts';
import { count } from '../../lib/names.ts';
import type { FactionUi } from '../types.ts';
import { EyrieBoard } from './Board.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, WOODEN } from './icons.ts';
import { EyrieDetails, EyrieStrip } from './Panel.tsx';
import { doomedText, LEADERS, sentence } from './words.ts';

const turmoilText = ({ turmoilCost: cost }: EyrieSummary) => {
  const points = cost === 0 ? 'no points' : cost === 1 ? '1 point' : `${cost} points`;
  return `you lose ${points}, your Decree is emptied, a new leader takes over and your Daylight ends.`;
};

export const eyrie: FactionUi = {
  id: 'eyrie',
  name: 'Eyrie Dynasties',
  color: 'blue',
  figure: FIGURE,
  wooden: WOODEN,
  hasBack: true,
  intro: {
    style:
      'You start in one corner and spread. Each turn you add orders to a Decree and must carry out all of it, or your government falls.',
    difficulty: 'Medium: rewards planning ahead',
  },
  pieces: { roost: { one: 'a roost', many: 'roosts', icon: printed('roost') } },
  deciding: {
    'eyrie.corner': 'choosing where to start',
    'eyrie.leader': 'choosing a leader',
    'eyrie.turmoil': 'choosing a new leader after turmoil',
    'eyrie.add': 'adding to the Decree',
    'eyrie.roost': 'placing a new roost',
    'eyrie.craft': 'crafting cards',
    'eyrie.decree': 'carrying out the Decree',
    'eyrie.end': 'finishing Daylight',
  },
  actions: {
    craft: 'Craft a card',
    addToDecree: 'Add a card to the Decree',
    newRoost: 'Place a new roost',
    recruit: 'Recruit',
    move: 'Move',
    battle: 'Battle',
    build: 'Build a roost',
    turmoil: 'Fall into turmoil',
    chooseLeader: 'Choose a leader',
  },
  piles: { recruit: 'Recruit column', move: 'Move column', battle: 'Battle column', build: 'Build column' },
  warning(option, { summary }) {
    // Whoever chooses turmoil itself has just read what it means.
    if (!option.causesTurmoil || option.action === 'turmoil') return null;
    return `This makes you fall into turmoil: ${turmoilText(summary as EyrieSummary)}`;
  },
  meaning({ options, kind }, { summary }) {
    const own = summary as EyrieSummary;
    if (options.some((o) => o.action === 'turmoil'))
      return `${options.every((o) => o.action === 'turmoil') ? 'Turmoil' : 'If you fall into turmoil'}: ${turmoilText(own)}`;
    return kind === 'eyrie.decree' ? doomedText(own) : null;
  },
  notable: (e) => (e.type === 'turmoil' ? 'Fell into turmoil' : null),
  sentence,
  abilities(summary) {
    const { leader } = summary as EyrieSummary;
    const lords = {
      name: 'Lords of the Forest',
      text: 'The Eyrie rule any clearing where they are tied for the most.',
    };
    const disdain = { name: 'Disdain for Trade', text: 'Crafting an item scores only 1 point.' };
    return leader
      ? [lords, disdain, { name: LEADERS[leader].name, text: LEADERS[leader].ability }]
      : [lords, disdain];
  },
  more(summary) {
    const { leader, leadersLeft, turmoilCost } = summary as EyrieSummary;
    const left = leadersLeft.filter((x) => x !== leader).map((x) => LEADERS[x].name);
    return [
      { name: 'Turmoil', text: `Would cost ${count(turmoilCost, 'point')} now` },
      { name: 'Leaders left', text: left.join(', ') || 'None, so all return after the next turmoil' },
    ];
  },
  explains,
  parts,
  onMap,
  scores: [
    {
      what: 'Each Evening, 1 to 7 roosts',
      piece: { kind: 'building', name: 'roost' },
      points: ROOSTS_TRACK.points,
    },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Place roosts. Every Evening you score for all the roosts you have on the map.',
      law: '7.6.1',
    },
    {
      title: 'Your turn',
      text: 'Add one or two cards to the Decree, then craft. Then carry out every card in the Decree, from left to right: recruit, move, battle and build.',
      law: '7.5',
    },
    {
      title: 'Good to know',
      text: 'If you can’t carry out a card, you fall into turmoil: you lose 1 point for each bird card in the Decree, and start it over with a new leader.',
      law: '7.7',
    },
    { title: 'Ruling', text: 'You rule a clearing in a tie too, if you have a piece there.', law: '7.2.2' },
  ],
  setup: {
    'eyrie.corner':
      'You spread out from here. Every turn you score for the roosts on the map, so you need room to build.',
    'eyrie.leader':
      'Each leader puts a Loyal Vizier in two columns of your Decree. Those are orders that you must carry out every turn.',
    'eyrie.turmoil':
      'You couldn’t carry out an order, so your Decree is emptied and your Daylight ends. A new leader puts a Loyal Vizier in two of its columns.',
  },
  soon: {
    addToDecree: ({ summary }) =>
      Object.values((summary as EyrieSummary).decree).some((orders) => orders.some((o) => o.card !== null))
        ? 'The cards from your last turns are still in the Decree, and all of it has to be done again. Add what you can do this turn and later ones.'
        : 'Your Decree starts again with only the Loyal Viziers. Add what you can do this turn and later ones.',
  },
  firstTurn: {
    'eyrie.add':
      'Then choose its column of the Decree. It stays there, and all of the Decree has to be done every turn. Otherwise you fall into turmoil and lose points.',
    'eyrie.craft': 'Your roosts craft cards from your hand. After that, resolve the Decree on your board.',
    'eyrie.decree':
      'Work through the Decree from left to right. Every card is one action in a clearing of its suit, and bird cards fit any suit. Build places a roost, and roosts score every Evening.',
  },
  Board: EyrieBoard,
  onBoard: ['turmoil', 'chooseLeader'],
  Strip: EyrieStrip,
  Details: EyrieDetails,
};
