import { type HundredsSummary, MOODS } from '@root/engine';
import { printed } from '../../lib/art.ts';
import type { FactionUi } from '../types.ts';
import { HundredsBoard } from './Board.tsx';
import { HundredsDetails } from './Details.tsx';
import { explains, onMap, parts } from './explains.ts';
import { FIGURE, FLAG, WOODEN } from './icons.ts';
import { HundredsStrip } from './Strip.tsx';
import { MOOD_WORDS, sentence } from './words.ts';

export const hundreds: FactionUi = {
  id: 'hundreds',
  name: 'Lord of the Hundreds',
  color: 'red',
  figure: FIGURE,
  wooden: WOODEN,
  champions: { warlord: { flag: FLAG } },
  hasBack: true,
  intro: {
    style:
      'You lead a swarm with a warlord in front, in a new mood every turn. Rule clearings where no enemy is left, hoard items and let mobs burn the rest.',
    difficulty: 'Medium: strong in battle, but a lost warlord costs a turn',
  },
  pieces: {
    warlord: { one: 'the warlord', many: 'warlords', icon: '' },
    stronghold: { one: 'a stronghold', many: 'strongholds', icon: printed('stronghold') },
    mob: { one: 'a mob', many: 'mobs', icon: printed('mob') },
  },
  deciding: {
    'hundreds.corner': 'choosing where to start',
    'hundreds.spread': 'choosing where a mob gathers',
    'hundreds.muster': 'choosing where to place warriors',
    'hundreds.anoint': 'anointing a new warlord',
    'hundreds.mood':
      'A mood lasts until your next Birdsong. Relentless and Wrathful help you attack at once.',
    'hundreds.lavish': 'deciding which items to give up',
    'hundreds.overflow': 'choosing an item to remove',
    'hundreds.trade': 'deciding whether to keep an item',
    'hundreds.loot': 'deciding whether to loot',
    'hundreds.spoils': 'taking an item',
    'hundreds.advance': 'advancing their warlord',
    'hundreds.jubilant': 'deciding whether to roll for another mob',
  },
  actions: {
    craft: 'Craft a card',
    move: 'Move',
    battle: 'Battle',
    build: 'Build a stronghold',
    incite: 'Incite a mob',
    corner: 'Start',
    muster: 'Place warriors',
    placeMob: 'Place a mob',
    anoint: 'Anoint a warlord',
    mood: 'Choose a mood',
    removeItem: 'Remove an item',
    keepItem: 'Keep the item',
    scoreItem: 'Remove the item for points',
    takeItem: 'Take an item',
    loot: 'Loot',
    fight: 'Just fight',
    rollMob: 'Roll the mob die',
  },
  spreads: { muster: (n) => `choose where to place ${n === 1 ? 'a warrior' : `${n} warriors`}` },
  piles: {},
  usesItems: true,
  sentence,
  warning({ action }, { summary }) {
    const { day } = summary as HundredsSummary;
    if (action !== 'end' || !day?.left) return null;
    const what = day.step === 'command' ? 'command' : 'advance your warlord';
    return `You can still ${what} ${day.left === 1 ? 'once' : `${day.left} times`}.`;
  },
  abilities: (summary) => {
    const { mood } = summary as HundredsSummary;
    return [
      { name: MOODS[mood].name, text: `${MOOD_WORDS[mood].short}.`, isOnStrip: true },
      {
        name: 'The Warlord',
        text: 'Can only be removed in battle, moved in their own turn, and placed by Anoint.',
      },
      {
        name: 'Contempt for Trade',
        text: 'A crafted item is kept without its points, or removed to score them.',
      },
      {
        name: 'Looters',
        text: 'When attacking, they may loot: their roll deals no hits, but if they then rule the clearing, they take an item the defender crafted.',
      },
    ];
  },
  explains,
  parts,
  onMap,
  onBoard: ['mood'],
  scores: [{ what: 'Oppressing 1 to 6 clearings, every Evening', points: [1, 1, 2, 2, 3, 4] }],
  basics: [
    {
      title: 'Points',
      text: 'Every Evening you score for the clearings you rule that have a piece of yours and none of an enemy: 1 point for one, up to 4 for six.',
      law: '14.6.2',
    },
    {
      title: 'Your turn',
      text: 'In Birdsong your mobs raze, warriors join your warlord and strongholds, and you choose a mood. In Daylight you first command: move, battle or build. Then you advance your warlord, which is a move and a battle. In the Evening you can incite mobs.',
      law: '14.5',
    },
    {
      title: 'Good to know',
      text: 'Items in the Hoard bring more actions, but each closes a mood. Battling somebody with a crafted item, you may loot it. A mob removes every enemy building and token in its clearing when your next turn begins.',
      law: '14.2.4',
    },
  ],
  setup: {
    'hundreds.corner': 'You start there with your warlord, 4 warriors and a stronghold.',
  },
  firstTurn: {
    'hundreds.mood':
      'A mood lasts until your next Birdsong. Relentless and Wrathful help you attack at once.',
    daylight: 'Command a move into a clearing you can rule alone, then advance your warlord into another.',
    evening: 'Incite a mob next to enemy buildings. It spreads to one more clearing every turn.',
  },
  soon: {
    build: 'A stronghold brings a warrior every turn, and it is what you craft with.',
    craft: 'Craft items to keep: each raises your Command or your Prowess.',
    incite: 'A mob removes enemy buildings and tokens in its clearing at the start of your next turn.',
  },
  Board: HundredsBoard,
  Strip: HundredsStrip,
  Details: HundredsDetails,
};
