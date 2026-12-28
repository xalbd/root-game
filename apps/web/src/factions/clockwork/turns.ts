import {
  type AutomatonSummary,
  type CardSuit,
  type ClockworkCorvidSummary,
  type ClockworkCultSummary,
  type ClockworkDuchySummary,
  type FactionId,
  MINISTERS,
  type Minister,
  type PlayerView,
  type VagabotSummary,
} from '@root/engine';
import { upper } from '../../lib/names.ts';

/* What a Clockwork bot does each turn, in our words, as its board says it. */

type Phase = PlayerView['turn']['phase'];
/** The order card's suit, or null before it is revealed. A frog counts as a bird on these boards. */
type Order = CardSuit | null;
export interface Line {
  /** The name of the step in the engine. */
  step: string;
  /** Of the Law of Rootbotics. */
  law: string;
  text: string;
  /** How it chooses when several would do, printed smaller below. */
  tie?: string;
}
/** What is printed for other order cards than this turn's. */
export interface Other {
  name: string;
  text: string;
}
type Turn = Record<Phase, Line[]> & { others?: Other[] };

const isBird = (order: Order) => order === 'bird' || order === 'frog';
/** "fox clearings" */
const ordered = (order: Order) =>
  order === null ? 'clearings of its suit' : isBird(order) ? 'clearings' : `${order} clearings`;
const hard = ({ level }: AutomatonSummary) => level === 'challenging' || level === 'nightmare';
const when = (is: boolean, line: Line): Line[] => (is ? [line] : []);

const reveal = (law: string): Line => ({ step: 'Reveal the order card', law, text: 'Reveal the order card' });
const craft = (law: string): Line => ({ step: 'Craft its item', law, text: 'Craft its item, for 1 point' });
const discard = (law: string): Line => ({
  step: 'Discard the order card',
  law,
  text: 'Discard the order card',
});
const nightmare = ({ level }: AutomatonSummary) =>
  when(level === 'nightmare', { step: 'Nightmare', law: '3.3.1', text: 'Nightmare: score 1 point' });

const BUILDS: Partial<Record<CardSuit, string>> = {
  fox: 'a sawmill',
  rabbit: 'a workshop',
  mouse: 'a recruiter',
};
const TRACKS: Partial<Record<CardSuit, string>> = {
  fox: 'sawmills',
  rabbit: 'workshops',
  mouse: 'recruiters',
};

function marquise(s: AutomatonSummary, order: Order): Turn {
  const bird = isBird(order);
  const has = (trait: string) => s.traits.includes(trait);
  const recruits = (s.level === 'easy' ? 2 : 4) * (bird && has('iron-will') ? 2 : 1);
  return {
    birdsong: [reveal('4.4.1'), craft('4.4.2')],
    daylight: [
      {
        step: 'Battle',
        law: '4.5.1',
        text: `Battle in all ${ordered(order)}`,
        tie: 'Against whoever has the most pieces there, then the most points.',
      },
      {
        step: 'Recruit',
        law: bird ? '4.7.2' : '4.5.2',
        text: bird
          ? `Recruit ${recruits}, half in each of the last two clearings it rules`
          : `Recruit ${recruits}, spread over the ${ordered(order)} it rules`,
        ...(!bird && { tie: 'Of three, the first gets the fourth warrior.' }),
      },
      ...when(hard(s), { step: 'Challenging', law: '3.3.1', text: 'Place 2 more in the first of those' }),
      {
        step: 'Build',
        law: bird ? '4.7.3' : '4.5.3',
        text: `Build ${(order && BUILDS[order]) ?? (bird ? 'what it has the most of' : 'what goes with the suit')} where it rules with the most warriors`,
        ...(bird && { tie: 'On a tie a sawmill, then a recruiter.' }),
      },
      {
        step: 'Move',
        law: bird ? '4.7.4' : '4.5.4',
        text: `Move all but 3 warriors out of each of the ${ordered(order)}, to where the most enemies are`,
      },
      ...when(bird, { step: 'Battle where it moved', law: '4.7.4', text: 'Battle where they arrived' }),
      ...when(has('blitz'), {
        step: 'Blitz',
        law: '3.3.2',
        text: 'Blitz: move out of the first clearing without enemies, and battle there',
      }),
      ...when(!bird, {
        step: 'Expand',
        law: '4.5.5',
        text: `If it built nothing and has 5 buildings or fewer, play another order card${has('overwhelming') ? ', once' : ''}`,
      }),
    ],
    evening: [
      {
        step: 'Score',
        law: '4.6.1',
        text: `Score its ${(order && TRACKS[order]) ?? (bird ? 'best track' : 'track of that suit')}`,
      },
      ...nightmare(s),
      discard('4.6.2'),
    ],
    others: bird
      ? []
      : [
          {
            name: 'With a bird card',
            text: 'it acts in all clearings. It recruits 2 in each of the last two that it rules, builds what it has the most of, battles where it moved, and scores its best track.',
          },
        ],
  };
}

function eyrie(s: AutomatonSummary): Turn {
  const has = (trait: string) => s.traits.includes(trait);
  return {
    birdsong: [
      reveal('5.4.1'),
      craft('5.4.2'),
      { step: 'A new roost', law: '5.4.4', text: 'Without a roost: place one with 4 warriors' },
      { step: 'Add it to the Decree', law: '5.4.3', text: 'Add the card to the Decree' },
    ],
    daylight: [
      {
        step: 'Recruit',
        law: '5.5.1',
        text: 'Each column: recruit 1 per card, at a roost',
        tie: 'Where the most enemy pieces are, then the fewest of its own warriors.',
      },
      {
        step: 'Move',
        law: '5.5.1',
        text: 'Each column: move from its largest army, but keep 1 warrior per card and its rule',
        tie: 'To where no roost is, then the fewest enemy pieces.',
      },
      {
        step: 'Battle',
        law: '5.5.1',
        text: 'Each column: battle whoever has the most buildings there. The longest column deals an extra hit',
        tie: 'Where no roost is, then the most buildings without defenders. Against the most pieces, then the most points.',
      },
      ...when(has('relentless'), {
        step: 'Relentless',
        law: '3.3.2',
        text: 'Relentless: remove defenseless buildings and tokens beside its warriors',
      }),
      { step: 'Build', law: '5.5.2', text: 'Build a roost in the first clearing it rules' },
      ...when(has('swoop'), {
        step: 'Swoop',
        law: '3.3.2',
        text: 'Swoop: place 2 warriors in the first clearing without its pieces',
      }),
      {
        step: 'Turmoil',
        law: '5.7',
        text: `If it could not ${has('nobility') ? 'recruit or ' : ''}build: ${has('nobility') ? 'score' : 'lose'} 1 point per bird card or Vizier, and discard the cards`,
      },
    ],
    evening: [{ step: 'Score', law: '5.6', text: 'Score its roosts' }, ...nightmare(s)],
  };
}

function alliance(s: AutomatonSummary, order: Order): Turn {
  const needed = s.level === 'easy' ? 4 : hard(s) ? 2 : 3;
  const has = (trait: string) => s.traits.includes(trait);
  return {
    birdsong: [
      reveal('6.4.1'),
      craft('6.4.2'),
      {
        step: 'Revolt',
        law: '6.4.3',
        text: isBird(order)
          ? 'No revolt yet, with a bird card'
          : `Revolt in one of the ${ordered(order)} with sympathy, where the most enemies are`,
        ...(!isBird(order) && {
          tie: 'Removes all enemy pieces there and places that base, if it is not on the map yet.',
        }),
      },
      {
        step: 'Public Pity',
        law: '6.4.4',
        text: 'If it did not: spread sympathy twice, or once with 5 or more on the map',
      },
    ],
    daylight: [
      {
        step: 'Spread sympathy',
        law: '6.5.1',
        text: 'Spread sympathy',
        tie: 'To a clearing of the suit next to its sympathy, with the fewest enemy warriors. If there is none, where the fewest enemy pieces are. If it can’t, it scores 5.',
      },
      {
        step: 'Surprise Revolt',
        law: '6.5.2',
        text: 'With a bird card: revolt in any clearing with sympathy',
      },
    ],
    evening: [
      {
        step: 'Organize',
        law: '6.6.1',
        text: `At each base with ${needed} warriors or more: remove them all and spread sympathy`,
      },
      { step: 'Recruit', law: '6.6.2', text: 'Recruit 1 warrior at each base' },
      ...when(has('wildfire'), {
        step: 'Wildfire',
        law: '3.3.2',
        text: 'Wildfire: spread sympathy without scoring',
      }),
      ...nightmare(s),
      discard('6.6.3'),
    ],
  };
}

/** What each character of the Vagabot does with a bird as order card. */
export const SPECIALS: Record<string, string> = {
  thief: 'Steal: take a random card from a player here',
  tinker: 'Day Labor: craft an item from the discard pile, for 1 point',
  ranger: 'Hideout: slip into a forest with 3 or more damaged items',
  vagrant: 'Instigate: make two others here battle',
  scoundrel: 'Scorched Earth: remove everything where 3 enemy pieces are, for 1 point',
  arbiter: 'No special action. He can join a defender’s battle instead',
};
/** What each order card makes it do (Rootbotics 7.5), and with its trait Questing. */
const PLANS: Record<string, string[]> = {
  fox: ['explore', 'battle', 'special'],
  rabbit: ['battle', 'repair', 'special'],
  mouse: ['quest', 'aid', 'battle', 'repair'],
  bird: ['explore', 'quest', 'aid', 'battle'],
};
const QUESTING: Record<string, string[]> = {
  fox: ['explore', 'special', 'battle'],
  rabbit: ['special', 'aid', 'battle'],
  mouse: ['quest', 'aid', 'battle'],
  bird: ['explore', 'quest', 'battle'],
};
function vagabot(s: AutomatonSummary): Turn {
  const { plan, character } = s as unknown as VagabotSummary;
  const has = (trait: string) => s.traits.includes(trait);
  const change = s.level === 'easy' ? -1 : hard(s) ? 1 : 0;
  const DOES: Record<string, Line> = {
    explore: { step: 'Explore', law: '7.5.1', text: 'Explore the nearest ruin, for an item' },
    quest: {
      step: 'Quest',
      law: '7.5.2',
      text: `Complete the quest in the nearest clearing of its suit, for 2 items and ${has('questing') ? '2 points' : '1 point'}`,
    },
    aid: {
      step: 'Aid',
      law: '7.5.3',
      text: `Aid a player ${has('questing') ? 'nearby' : 'here'}: take their items, for ${has('helper') ? '2 points' : '1 point'} each`,
      tie: 'Whoever has the fewest points and any items. They draw as many cards.',
    },
    battle: {
      step: 'Battle',
      law: '7.5.4',
      text: has('berserker')
        ? 'Battle where the most enemy pieces are, again and again'
        : 'Battle the player with the most points, again and again',
      tie: 'Scores 1 for each warrior it removes. After the first battle, each costs 2 items.',
    },
    repair: { step: 'Repair', law: '7.5.5', text: 'Repair 1 item' },
    special: { step: 'Special', law: '7.5.6', text: SPECIALS[character] ?? 'Use its special action' },
  };
  return {
    birdsong: [
      reveal('7.4.1'),
      craft('7.4.2'),
      { step: 'Slip', law: '7.4.3', text: 'With 2 undamaged items or fewer: slip into a forest to rest' },
    ],
    daylight: [
      ...plan.flatMap((x) => DOES[x] ?? []),
      ...when(plan.length === 0, {
        step: '',
        law: '7.5',
        text: 'The order card decides what it does',
      }),
      ...when(has('adventurer') && plan.length > 0, {
        step: 'Quest',
        law: '3.3.2',
        text: 'Adventurer: complete more quests with what is left',
      }),
    ],
    evening: [
      {
        step: 'Refresh',
        law: '7.6.1',
        text: `Turn ${6 + change} items face up, or ${4 + change} with any damaged`,
      },
      {
        step: 'Repair',
        law: '7.6.2',
        text: `Repair ${has('berserker') ? '2 items' : '1 item'}, or all in a forest`,
      },
      ...nightmare(s),
      discard('7.6.3'),
    ],
    others: [
      ...Object.entries(has('questing') ? QUESTING : PLANS)
        .filter(([, does]) => does.join() !== plan.join())
        .map(([suit, does]) => ({ name: upper(suit), text: does.join(', ') })),
      ...Object.entries(DOES).flatMap(([id, { text }]) =>
        plan.some((x) => x === id) ? [] : [{ name: upper(id), text }],
      ),
    ],
  };
}

/** What those do who have a step of their own (Rootbotics 10.7). */
const MINISTRY: [Minister, string, string][] = [
  ['marshal', '10.7.2', 'place a warrior'],
  ['brigadier', '10.7.4', 'dig again'],
  ['banker', '10.7.5', 'build again'],
  ['mayor', '10.7.6', 'a warrior for 1 point'],
  ['earl', '10.7.7', 'score 1 for each citadel'],
  ['baron', '10.7.8', 'score 1 for each market'],
  ['duchess', '10.7.9', 'score 2 for 3 tunnels'],
];
function duchy(s: AutomatonSummary, order: Order): Turn {
  const { ministers, recruit } = s as unknown as ClockworkDuchySummary;
  const has = (trait: string) => s.traits.includes(trait);
  const party = has('overwhelm') ? 3 : 4;
  return {
    birdsong: [
      reveal('10.4.1'),
      craft('10.4.2'),
      {
        step: 'Recruit',
        law: '10.4.3',
        text: `Recruit ${recruit} into the Burrow`,
        tie: 'Each citadel on the map adds 1.',
      },
    ],
    daylight: [
      {
        step: 'Dig',
        law: '10.5.1',
        text: `Dig up with ${party} warriors in one of the ${ordered(order)}${has('overwhelm') ? ', twice' : ''}`,
        tie: `Where it has neither tunnel nor building, ${order === null || !isBird(order) ? 'with the most empty slots, then the fewest warriors' : 'with the most enemy buildings and tokens'}.`,
      },
      {
        step: 'Battle',
        law: '10.5.2',
        text: `Battle in all ${ordered(order)}`,
        tie: 'Against the most buildings there, then the most pieces.',
      },
      {
        step: 'Build',
        law: '10.5.3',
        text: 'Build where it rules with the most: a citadel with 9 or more in supply, else a market. 1 point if it can’t',
      },
      ...MINISTRY.filter(([id]) => ministers.some((x) => x.id === id && x.swayed)).map(([id, law, does]) => ({
        step: MINISTERS[id].name,
        law,
        text: `${MINISTERS[id].name.replace(/ of .*/, '')}: ${does}`,
      })),
    ],
    evening: [
      {
        step: 'Rally',
        law: '10.6.1',
        text: `Retreat from ${ordered(order)} with only 1 or 2`,
        tie: 'To a clearing with its building next to them, or to the Burrow.',
      },
      {
        step: 'Return to the Burrow',
        law: '10.6.1',
        text: 'Leave 4 in each clearing, the rest go to the Burrow',
      },
      { step: 'Score', law: '10.6.2', text: 'Score 1 for each market' },
      {
        step: 'Sway',
        law: '10.6.3',
        text: order === null || isBird(order) ? 'Sway a minister' : `Sway a ${order} minister`,
        tie: 'The top one of the suit, or else the last of all.',
      },
      ...nightmare(s),
      discard('10.6.4'),
    ],
  };
}

function corvid(s: AutomatonSummary, order: Order): Turn {
  const { recruit } = s as unknown as ClockworkCorvidSummary;
  const twice = s.traits.includes('mastermind') ? ', twice' : '';
  return {
    birdsong: [
      reveal('11.4.1'),
      craft('11.4.2'),
      {
        step: 'Recruit',
        law: '11.4.3',
        text: `Recruit ${recruit} in each of two ${ordered(order)}`,
        tie: 'Where it has no plot, then the most warriors.',
      },
      {
        step: 'Flip plots',
        law: '11.4.4',
        text: 'Flip every plot. Each scores 1 for every plot then face up',
      },
    ],
    daylight: [
      {
        step: 'Battle',
        law: '11.5.1',
        text: `Battle in all ${ordered(order)} where it has 2 warriors or more`,
        tie: 'Against the most buildings and tokens there, then the most points.',
      },
      {
        step: 'Move',
        law: '11.5.2',
        text: `Move all but 2 warriors out of the ${ordered(order)} with a face-up plot, to where it has no plot yet`,
      },
      {
        step: 'Plot',
        law: '11.5.3',
        text: `Trade a warrior for a plot in one of the ${ordered(order)}${twice}`,
      },
      {
        step: 'The Plot Thickens',
        law: '11.5.4',
        text: 'Trade another in the fullest clearing with 3 or more and no plot',
      },
    ],
    evening: [
      { step: 'Score', law: '11.6.1', text: 'Score 1 for each face-up extortion' },
      ...nightmare(s),
      discard('11.6.2'),
    ],
  };
}

function cult(s: AutomatonSummary, order: Order): Turn {
  const { rituals } = s as unknown as ClockworkCultSummary;
  return {
    birdsong: [
      {
        step: 'Set the order',
        law: '8.4.1',
        text: 'The most common suit in the Lost Souls is the order, or bird on a tie',
      },
      {
        step: 'Perform conspiracies',
        law: '8.4.2',
        text: `For each acolyte: move the marker on, and do what it says in the ${ordered(order)}`,
      },
    ],
    daylight: [
      {
        step: 'Rituals',
        law: '8.5',
        text: `Reveal the top ${rituals} Lost Souls. Each places a warrior in a clearing of its suit, and a garden if it rules there. A bird makes one of its warriors an acolyte`,
        tie: 'Where there are free slots, then the most enemy buildings.',
      },
    ],
    evening: [
      {
        step: 'Score',
        law: '8.6.1',
        text: isBird(order)
          ? 'Score its shortest garden track'
          : `Score its ${order ? `${order} gardens` : 'gardens of the order'}`,
      },
      {
        step: 'Discard the Lost Souls',
        law: '8.6.2',
        text: 'Discard all other Lost Souls',
      },
      { step: 'Craft', law: '8.6.4', text: 'Craft the item on a new card, for 1 point' },
      {
        step: 'Add it to the Lost Souls',
        law: '8.6.4',
        text: `Add that card${s.traits.includes('erratic') ? ' and another' : ''} to the Lost Souls`,
      },
      ...nightmare(s),
    ],
  };
}

function riverfolk(s: AutomatonSummary, order: Order): Turn {
  const garrison = s.level === 'easy' ? '' : ` with ${hard(s) ? '2 warriors' : 'a warrior'}`;
  return {
    birdsong: [
      { step: 'Stock the Market', law: '9.4.1', text: 'Fill the Market up to 5 cards' },
      {
        step: 'Craft an item',
        law: '9.4.2',
        text: 'Craft the first new card with an item, for 1 point',
      },
    ],
    daylight: [
      {
        step: 'Build and garrison',
        law: '9.5.1',
        text: `Place a trade post${garrison} in one of the ${ordered(order)}, beside whoever paid the most`,
      },
      {
        step: 'Recruit',
        law: '9.5.2',
        text: isBird(order)
          ? 'Recruit 1 in each clearing on the river'
          : `Recruit 1 in each of the ${ordered(order)}`,
      },
      {
        step: 'Check for Protectionism',
        law: '9.2.4',
        text: 'It turns to Protectionism if nobody has paid, or if no warriors are left in its supply',
      },
      {
        step: 'Organize',
        law: '9.5.3',
        text: 'Protectionism: score 1 point, and place 2 warriors where the most enemies are',
      },
      {
        step: 'Battle',
        law: '9.5.4',
        text: `Protectionism: battle in all ${ordered(order)}, or everywhere if nobody has paid`,
        tie: 'Against whoever has paid the fewest warriors.',
      },
    ],
    evening: [
      {
        step: 'Score',
        law: '9.6.1',
        text: 'Score 1 for each warrior of whoever paid the most',
      },
      {
        step: 'Racketeering',
        law: '9.6.2',
        text: 'Protectionism: all but 2 in each clearing go to Payments',
      },
      {
        step: 'Discard from the Market',
        law: '9.6.3',
        text: 'Discard the leftmost card, or 2 if nobody had paid',
      },
      ...nightmare(s),
    ],
  };
}

const TURNS: Record<FactionId, (s: AutomatonSummary, order: Order) => Turn> = {
  'clockwork-marquise': marquise,
  'clockwork-eyrie': eyrie,
  'clockwork-alliance': alliance,
  'clockwork-vagabot': vagabot,
  'clockwork-duchy': duchy,
  'clockwork-corvid': corvid,
  'clockwork-cult': cult,
  'clockwork-riverfolk': riverfolk,
};
export const turnOf = (bot: FactionId, summary: AutomatonSummary, order: Order): Turn =>
  TURNS[bot]?.(summary, order) ?? { birdsong: [], daylight: [], evening: [] };

/** For steps whose name in the engine says too little without the board. */
const PLAIN: Record<string, string> = {
  'A new roost': 'Place a new roost',
  // The ministers of the Duchy.
  Marshal: 'Its Marshal places a warrior',
  Brigadier: 'Its Brigadier digs',
  Banker: 'Its Banker builds',
  Mayor: 'Its Mayor trades a warrior for a point',
  'Earl of Stone': 'Score for its citadels',
  'Baron of Dirt': 'Score for its markets',
  'Duchess of Mud': 'Score for its tunnels',
  Rally: 'Retreat with small groups',
  Sway: 'Sway a minister',
  Plot: 'Place a plot',
  'The Plot Thickens': 'Place another plot',
  Craft: 'Reveal a card to craft',
  Organize: 'Place warriors, under Protectionism',
  Racketeering: 'Take warriors into Payments',
  Challenging: 'Place 2 more warriors',
  Expand: 'Play another order card',
  Nightmare: 'Score 1 point',
  Score: 'Score points',
  Special: 'Its special action',
};
export const nextStep = ({ step }: AutomatonSummary): string | null => step && (PLAIN[step] ?? step);
