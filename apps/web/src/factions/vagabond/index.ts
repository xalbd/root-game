import { CHARACTERS, POINTS_FOR_AIDING_ALLY, STEPS, type VagabondSummary } from '@root/engine';
import { count } from '../../lib/names.ts';
import type { FactionUi } from '../types.ts';
import { VagabondBoard } from './Board.tsx';
import { VagabondDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE } from './icons.ts';
import { PAWNS } from './pawns.ts';
import { VagabondStrip } from './Strip.tsx';
import { SPECIAL, sentence } from './words.ts';

/** Used up by actions. Tea, coins and bags are worth more face up. */
const FOR_ACTIONS = ['boot', 'sword', 'torch', 'crossbow', 'hammer'];

export const vagabond: FactionUi = {
  id: 'vagabond',
  name: 'Vagabond',
  color: 'grey',
  figure: FIGURE,
  wooden: PAWNS.thief,
  champions: PAWNS,
  pawn: (summary) => (summary as VagabondSummary).character,
  motif: 'M-2-9h4l-.7 6.3 6.7-.7v4l-6.7-.7.7 9.1h-4l.7-9.1-6.7.7v-4l6.7.7z',
  intro: {
    style:
      'You wander alone with a bag of items, and every action uses one up for a while. Explore ruins, complete quests, and help the others or rob them.',
    difficulty: 'Medium: no army to run, but many choices',
  },
  pieces: {},
  deciding: {
    'vagabond.character': 'choosing a character',
    'vagabond.forest': 'choosing where to start',
    'vagabond.refresh': 'refreshing items',
    'vagabond.slip': 'deciding whether to slip away',
    'vagabond.aid': 'choosing what to take for their aid',
    'vagabond.instigate': 'choosing who has to fight',
    'vagabond.coerce': 'choosing what to do with a card',
    'vagabond.ally': 'deciding whether to fight with an ally',
    'vagabond.damage': 'choosing which items are damaged',
    'vagabond.capacity': 'choosing which items to leave behind',
  },
  actions: {
    move: 'Move',
    battle: 'Battle',
    explore: 'Explore the ruin',
    strike: 'Strike',
    aid: 'Aid',
    quest: 'Complete a quest',
    craft: 'Craft a card',
    repair: 'Repair an item',
    steal: 'Steal',
    dayLabor: 'Use Day Labor',
    hideout: 'Use Hideout',
    instigate: 'Instigate',
    scorch: 'Use Scorched Earth',
    improvise: 'Improvise',
    glide: 'Glide',
    con: 'Con',
    duel: 'Duel',
    coerce: 'Coerce',
    // They use theirs in battle.
    arbiter: 'Protector',
    'use:faction': 'Use Swift Strike',
    slip: 'Slip',
    takeItem: 'Take an item',
    placePawn: 'Start',
    chooseCharacter: 'Choose a character',
  },
  spreads: {
    refresh: (n) => `choose which ${count(n, 'item')} to turn face up`,
    aid: () => 'choose which item to turn face down for it',
    improvise: () => 'choose which item to use instead',
    con: (n) => `choose which ${count(n, 'item')} to turn face down for it`,
    duel: () => 'choose which item to turn face down and damage',
    hideout: (n) => `choose which ${count(n, 'item')} to repair`,
    damage: (n) => `choose which ${count(n, 'item')} to damage`,
    removeItems: (n) => `choose which ${count(n, 'item')} to lose for good`,
  },
  piles: { questDeck: 'quest deck', quests: 'open quests', questsDone: 'completed quests' },
  undoable: ['move', 'slip', 'ally'],
  usesItems: true,
  strength: ({ items }) => count(items.filter((i) => i.item === 'sword' && !i.damaged).length, 'sword'),
  limit: { by: 'undamaged swords', only: (hits) => count(hits, 'sword') },
  unarmed: 'No undamaged swords', // Law 9.2.6
  craftsWith: (icons) => `Exhausts ${count(icons, 'hammer')}`, // Law 9.5.8
  warning(option, { summary, items }) {
    const { relationships } = summary as VagabondSummary;
    const isPeaceful = option.target !== undefined && relationships[option.target]?.status !== 'hostile';
    switch (option.action) {
      case 'strike':
        return isPeaceful && option.subject?.type === 'warrior'
          ? 'Removing a warrior turns this player hostile.'
          : null;
      case 'battle':
        // Without warriors there is nothing to roll with, and none to remove.
        return isPeaceful && option.battle?.rolled.defender !== 0
          ? "You can't simply take this back. If you remove any warriors, this player turns hostile."
          : null;
      case 'end': {
        const left = items.filter((i) => !i.exhausted && !i.damaged && FOR_ACTIONS.includes(i.item)).length;
        if (left === 0) return null;
        return `You have ${count(left, 'item')} left to act with. Ending your turn draws cards, so it can't simply be undone.`;
      }
      default:
        return null;
    }
  },
  sentence,
  variant(summary) {
    const { character } = summary as VagabondSummary;
    return character && CHARACTERS[character].name;
  },
  abilities(summary) {
    const { character } = summary as VagabondSummary;
    const always = [
      { name: 'Nimble', text: 'Moves whoever rules.' },
      {
        name: 'Lone Wanderer',
        text: 'The pawn is no warrior and can’t be removed. Whatever removes all enemy pieces from its clearing damages 3 items instead.',
      },
      {
        name: 'Hostile',
        text: `1 more boot to enter where they have warriors, and +1 per piece of theirs removed in battle in the Vagabond’s turn.`,
      },
      {
        name: 'Allied',
        text: `Their warriors can move and battle with the Vagabond, and each aid scores +${POINTS_FOR_AIDING_ALLY}.`,
      },
    ];
    if (!character) return always;
    const { name, short } = SPECIAL[character];
    return [...always, { name, text: `${short}.`, isOnBoard: true }];
  },
  more(summary) {
    const { quests, draw, itemLimit } = summary as VagabondSummary;
    const now = [quests.done.length, `draws ${count(draw, 'card')}`, `carries ${count(itemLimit, 'item')}`];
    return [{ name: 'Quests done', text: now.join(' · ') }];
  },
  explains,
  parts,
  onMap,
  scores: [
    { what: 'Quests of the same suit, or draw 2 cards', points: [1, 2, 3, 4] },
    { what: 'Each item from a ruin', points: [1] },
    {
      what: 'Each step up with a faction',
      points: [STEPS.indifferent, STEPS.friendly1, STEPS.friendly2].map((step) => step?.points ?? 0),
    },
    { what: 'Each aid to an ally', points: [POINTS_FOR_AIDING_ALLY] },
    { what: 'Each hostile piece removed in battle on the Vagabond’s turn', points: [1] },
  ],
  basics: [
    {
      title: 'Points',
      text: 'Complete quests, explore ruins, and aid the others until they trust you. Once someone is hostile, you score for beating them in battle.',
      law: '9.2.9',
    },
    {
      title: 'Your turn',
      text: 'Some of your items turn face up in Birdsong. Every action turns the items it needs face down: boots to move, swords to battle, torches to explore.',
      law: '9.5',
    },
    {
      title: 'Good to know',
      text: 'You are one piece that can’t be removed and never rules. Hits damage your items instead, until you repair them or rest in a forest.',
      law: '9.2.7',
    },
  ],
  dealtBeside: { card: (id) => id, name: (id) => CHARACTERS[id as keyof typeof CHARACTERS]?.name ?? id },
  setup: {
    'vagabond.character': 'You use items for almost everything you do, and find or craft more as you play.',
    'vagabond.forest':
      'In your first turn you can slip into any clearing next to it. Ruins hide items for you to find.',
    'battle.hits':
      'Each hit damages one item. You can’t use it again until you repair it, or rest in a forest at the end of your turn. Swords you lose make you weaker in battle.',
  },
  soon: {
    quest: 'A quest scores 1 point for each quest of its suit you have done, or draws 2 cards.',
    improvise: 'Any item can stand in for one that a quest here needs. It is damaged for that.',
    con: 'Any two items complete a quest here.',
    explore: 'Exploring a ruin scores 1 point, and you keep the item you find.',
    // Law 9.2.9.1 and 9.2.9.3.3.
    aid: ({ summary }, options) => {
      const { relationships } = summary as VagabondSummary;
      const sees = new Set(
        options.flatMap((o) =>
          o.target === undefined ? [] : [relationships[o.target]?.status ?? 'indifferent'],
        ),
      );
      const item = 'You may also take an item they crafted.';
      if (sees.has('indifferent'))
        return `One Aid makes an indifferent faction friendly, and scores 1 point. ${item}`;
      return sees.has('friendly1') || sees.has('friendly2')
        ? `To improve a relationship further, Aid them several times in the same turn. ${item}`
        : null;
    },
  },
  firstTurn: {
    'vagabond.slip': 'You have only one piece, and you act where it stands.',
    daylight:
      'Every action uses up items from your satchel. Boots move you, and a torch finds an item in a ruin, for 1 point. You also score for quests, and when aid improves how others see you.',
  },
  Board: VagabondBoard,
  afterDrawing: ['vagabond.capacity'],
  onBoard: ['chooseCharacter'],
  Strip: VagabondStrip,
  Details: VagabondDetails,
};
/** Law 9.7. The same but for the pawn. Black is the colour of the Knaves, who are never in a game with them (18.2.1). */
export const secondVagabond: FactionUi = {
  ...vagabond,
  id: 'vagabond-2',
  name: 'Second Vagabond',
  nameWithVariant: 'Vagabond',
  color: 'black',
  wooden: PAWNS.ronin,
  intro: {
    style:
      'Another Vagabond, with a character of its own. You both race for the same three quests, and each ruin hides two items.',
    difficulty: 'Medium: no army to run, but many choices',
  },
  figure: { ...FIGURE, fill: '#2a2527' },
};
