import type {
  AutomatonSummary,
  CardSuit,
  ClockworkCultSummary,
  SeatView,
  VagabotEvent,
  VagabotSummary,
} from '@root/engine';
import { GARDENS_TRACK } from '@root/engine';
import type { ComponentType } from 'react';
import type { Rule } from '../../lib/basics.ts';
import { count } from '../../lib/names.ts';
import { alliance } from '../alliance/index.ts';
import { corvid } from '../corvid/index.ts';
import { cult } from '../cult/index.ts';
import { duchy } from '../duchy/index.ts';
import { eyrie } from '../eyrie/index.ts';
import { marquise } from '../marquise/index.ts';
import { riverfolk } from '../riverfolk/index.ts';
import type { FactionUi, PanelProps } from '../types.ts';
import { vagabond } from '../vagabond/index.ts';
import { botBoard } from './Board.tsx';
import { changesOf, charactersOf } from './choice.ts';
import { CorvidState, CorvidStrip } from './corvidParts.tsx';
import { LizardNext, LizardOrder, LizardState, LizardStrip } from './cultParts.tsx';
import { BotDetails } from './Details.tsx';
import { DuchyState, DuchyStrip } from './duchyParts.tsx';
import { OrderCard } from './OrderCard.tsx';
import { onMap } from './onMap.ts';
import { orderOf, suitOf } from './order.ts';
import { parts } from './parts.ts';
import { marketOf, Prices, RobotState, RobotStrip } from './riverfolkParts.tsx';
import { AllianceState, EyrieState, MarquiseState, VagabotState } from './States.tsx';
import { AllianceStrip, botStrip, EyrieStrip, MarquiseStrip, VagabotStrip } from './Strip.tsx';
import { nextStep, SPECIALS } from './turns.ts';
import { cogwheels, drillbits, lizards, paid, robots } from './words.ts';

const ORDER = 'orders';
const ACT = 'clockwork.act';
type Own = Pick<FactionUi, 'id' | 'name' | 'abilities' | 'intro'> &
  Partial<FactionUi> & {
    State: ComponentType<PanelProps>;
    Small: ComponentType<PanelProps>;
    /** What is known of its next order. */
    Next?: ComponentType<PanelProps>;
    /** What decides its turn, if that isn't an order card. */
    Order?: ComponentType<PanelProps>;
    suitIn?: (seat: SeatView) => CardSuit | null;
    /** The widths of its board's parts. */
    columns?: string;
    /** Leaves room for the Evening below its Daylight. */
    hasShortDaylight?: boolean;
  };

/** Law of Rootbotics: it has the pieces and colours of the faction whose place it takes, and a board of its own. */
function bot(
  like: FactionUi,
  {
    State,
    Small,
    Next,
    Order = OrderCard,
    suitIn = (seat) => suitOf(orderOf(seat)),
    columns = 'grid-cols-[6.5rem_10rem_14rem_minmax(0,1fr)_6.75rem]',
    hasShortDaylight = false,
    ...own
  }: Own,
): FactionUi {
  const { color, figure, wooden, hasBack, motif, pieces, ownClearing } = like;
  return {
    color,
    figure,
    ...(wooden && { wooden }),
    ...(hasBack && { hasBack }),
    ...(motif && { motif }),
    ...(ownClearing && { ownClearing }),
    pieces,
    isBot: true,
    deciding: { [ACT]: 'following their board' },
    actions: {},
    onlyCard: ORDER,
    next: (kind, summary) => (kind === ACT ? nextStep(summary as AutomatonSummary) : null),
    more: (summary) =>
      changesOf(own.id, summary as AutomatonSummary).map(({ name, text }) => ({ name, text })),
    sentence: () => null,
    Board: botBoard({ columns, hasShortDaylight, suitIn, Order, State }),
    Strip: botStrip(Small, suitIn, Next),
    Details: BotDetails,
    ...(onMap[own.id] && { onMap: onMap[own.id] }),
    ...own,
    abilities: (...about) => [...(own.abilities?.(...about) ?? []), dexterity],
    parts: { ...parts, ...own.parts },
    piles: { [ORDER]: 'order card', ...own.piles },
    intoPile: { [ORDER]: { did: 'revealed', end: ' as order card' }, ...own.intoPile },
  };
}

type Said = [text: string, law: string];
const basics = (points: Said, turn: Said, tip: Said): Rule[] =>
  Object.entries({ 'Its points': points, 'Its turn': turn, 'Good to know': tip }).map(
    ([title, [text, law]]) => ({ title, text, law: `Rootbotics ${law}` }),
  );
const surprises = { name: 'Hates Surprises', text: "Ambush cards can't be played against it." };
/** Printed on every one of their boards (Rootbotics 2.8.1). */
const dexterity = {
  name: 'Poor Manual Dexterity',
  text: 'It has no hand. If you would take a card from it, draw one instead. If you would give it a card, discard that card and it scores 1.',
};

export const clockwork: FactionUi[] = [
  bot(marquise, {
    id: 'clockwork-marquise',
    name: 'Mechanical Marquise',
    intro: {
      style:
        'Warriors almost everywhere from the start. Battles, recruits, builds and marches wherever its order card points.',
      difficulty: 'Fills the map and fights a lot',
    },
    basics: basics(
      [
        'Scores 1 point for each item it crafts, and every Evening for the kind of building its order card names.',
        '4.6.1',
      ],
      [
        'Reveals an order card, then battles, recruits, builds and moves in the clearings of that suit.',
        '4.5',
      ],
      ["You can't play ambush cards against it. Tear down its longest row of buildings to slow it.", '2.8.2'],
    ),
    abilities: () => [
      { name: 'The Keep', text: 'Only it can place pieces in the clearing with the keep.' },
      surprises,
    ],
    parts: {
      tracks: {
        text: 'Its order card picks the track that scores in the Evening: sawmills for fox, workshops for rabbit, recruiters for mouse, and the best one for a bird.',
        law: 'Rootbotics 4.6.1',
      },
    },
    columns: 'grid-cols-[6.5rem_9.25rem_15.25rem_minmax(0,1fr)_6.75rem]',
    State: MarquiseState,
    Small: MarquiseStrip,
  }),
  bot(eyrie, {
    id: 'clockwork-eyrie',
    name: 'Electric Eyrie',
    intro: {
      style:
        'Its Decree grows by a card each turn, so it recruits, moves and battles more and more, until it falls into turmoil.',
      difficulty: 'Scores every turn for its roosts',
    },
    basics: basics(
      ['Scores every Evening for all the roosts it has on the map.', '5.6'],
      ['Adds its order card to its Decree, then each column recruits, moves and battles.', '5.5'],
      ['If it has no room for a new roost, it falls into turmoil: it loses points and its Decree.', '5.7'],
    ),
    abilities: () => [
      { name: 'Lords of the Forest', text: 'Rules any clearing where it is tied for the most.' },
      surprises,
    ],
    piles: { fox: 'fox column', mouse: 'mouse column', rabbit: 'rabbit column', bird: 'bird column' },
    sentence: (e, { seat }) =>
      e.type === 'viziersTucked'
        ? `${seat} started their Decree with ${e.count === 1 ? 'a Loyal Vizier' : `${e.count} Loyal Viziers`}.`
        : null,
    parts: {
      roosts: {
        text: 'Every Evening it scores the points below its last roost on the map.',
        law: 'Rootbotics 5.6',
      },
      decree: {
        text: 'Every turn each column recruits, moves and battles once, in clearings of its suit. More cards mean more warriors.',
        law: 'Rootbotics 5.5.1',
      },
    },
    columns: 'grid-cols-[6.5rem_9.75rem_15.25rem_minmax(0,1fr)_6.75rem]',
    State: EyrieState,
    Small: EyrieStrip,
  }),
  bot(alliance, {
    id: 'clockwork-alliance',
    name: 'Automated Alliance',
    intro: {
      style: 'Spreads sympathy every turn and never starts a battle. Its revolts wipe out whole clearings.',
      difficulty: 'Slow at first, hard to stop later',
    },
    deciding: {
      [ACT]: 'following their board',
      'clockwork-alliance.outrage': 'paying for Outrage',
    },
    basics: basics(
      ['Scores for each sympathy token it places, and later ones score more.', '6.5.1'],
      ['Revolts where it has sympathy, or spreads it, and gathers warriors at its bases.', '6.4'],
      [
        'If you move warriors into its sympathy or remove it, you discard a card of that suit, or it scores.',
        '6.2.3',
      ],
    ),
    abilities: () => [
      { name: 'Automated Ambush', text: 'Deals an extra hit when its warriors defend.' },
      {
        name: 'Automated Outrage',
        text: 'Whoever moves warriors into sympathy or removes it discards a matching card, or else it scores 1.',
      },
    ],
    parts: {
      bases: {
        brief: 'When one is removed, all sympathy in clearings of its suit goes too.',
        text: 'Each comes from a revolt and recruits a warrior every Evening.',
        law: 'Rootbotics 6.6.2',
      },
      sympathy: {
        brief:
          '1 token per clearing. 1 point less where an enemy has 3 or more warriors. With 5 or more on the map, the Alliance spreads less.',
        text: 'Each token scores when it is placed, and later ones score more.',
        law: 'Rootbotics 6.5.1',
      },
    },
    hasShortDaylight: true,
    State: AllianceState,
    Small: AllianceStrip,
  }),
  bot(vagabond, {
    id: 'clockwork-vagabot',
    name: 'Vagabot',
    intro: {
      style:
        'Wanders from ruin to quest to battle, and gets stronger with each item. Takes what you crafted.',
      difficulty: 'Attacks whoever leads',
    },
    usesItems: true,
    strength: ({ summary }) => `up to ${count((summary as unknown as VagabotSummary).most, 'hit')}`,
    limit: { by: 'its Battle Track', only: (hits) => `${hits} with its Battle Track` },
    unarmed: 'No undamaged items',
    variant(summary) {
      const { character } = summary as unknown as VagabotSummary;
      return nameOf(character);
    },
    basics: basics(
      ['Scores for quests, for aiding others, and for every piece it removes.', '7.5'],
      ['Its order card says what it does. It turns an item face down for each step.', '7.5'],
      [
        'Items you craft can be taken from you. Hits damage its items, and with few left it rests in a forest.',
        '7.4.3',
      ],
    ),
    abilities(summary) {
      const { character } = summary as unknown as VagabotSummary;
      const who = charactersOf('clockwork-vagabot').find((x) => x.id === character);
      const nimble = { name: 'Nimble', text: 'Moves whoever rules.' };
      const wanderer = { name: 'Lone Wanderer', text: 'The pawn is no warrior and can’t be removed.' };
      return who
        ? [
            nimble,
            wanderer,
            { name: who.name, text: SHORT[character] ?? SPECIALS[character] ?? who.text },
            surprises,
          ]
        : [nimble, wanderer, surprises];
    },
    sentence(event, { seat, clearing }) {
      const e = event as VagabotEvent;
      switch (e.type) {
        case 'characterChosen':
          return `${seat} is the ${nameOf(e.character)}.`;
        case 'slotCovered':
          return `${seat} left an item on a building slot in ${clearing(e.at)}. Nothing can be built on it any more.`;
        default:
          return null; // slipped, which the move says
      }
    },
    piles: { questDeck: 'quest deck', quests: 'open quest', questsDone: 'completed quests' },
    intoPile: {
      quests: { did: 'drew', end: ' as their quest' },
      questsDone: { did: 'completed', end: '' },
    },
    parts: {
      satchel: {
        text: 'It turns an item face down for each action, whatever is on it.',
        law: 'Rootbotics 7.2.3',
      },
      damaged: { text: 'Hits damage its items, face-down ones first.', law: 'Rootbotics 7.2.5' },
      track: {
        text: 'With 6, 9 and 12 undamaged items one more lies here. The first two each raise the most hits it can roll by one, and the third deals an extra hit when it attacks.',
        law: 'Rootbotics 7.2.4',
      },
    },
    State: VagabotState,
    Small: VagabotStrip,
    columns: 'grid-cols-[5.5rem_9.5rem_14.5rem_minmax(0,1fr)_5.75rem]',
  }),
  bot(duchy, {
    id: 'clockwork-duchy',
    name: 'Drillbit Duchy',
    intro: {
      style:
        'Gathers warriors in its Burrow and digs up wherever its order card points. Each minister it sways makes its turns longer.',
      difficulty: 'Slow at first, does more every turn',
    },
    deciding: {
      [ACT]: 'following their board',
      'clockwork-duchy.errors': 'paying for the building they removed',
    },
    basics: basics(
      ['Scores 1 point for each market every Evening, and more with its ministers.', '10.6.2'],
      ['Digs a tunnel, battles and builds in the clearings of its suit. Then each minister acts.', '10.5'],
      ['Remove a building: the lowest minister it has swayed leaves.', '10.2.1'],
    ),
    abilities: () => [
      {
        name: 'Cost of Errors',
        text: 'When any of its buildings are removed, its lowest swayed minister leaves.',
      },
      surprises,
    ],
    sentence: drillbits,
    parts: {
      ministers: {
        text: 'Those with a crown are swayed and act every turn, from top to bottom. It sways one more every Evening: the first of the suit of its order card, or else the last one.',
        law: 'Rootbotics 10.6.3',
      },
    },
    columns: 'grid-cols-[5.5rem_10.25rem_13.25rem_minmax(0,1fr)_6rem]',
    State: DuchyState,
    Small: DuchyStrip,
  }),
  bot(corvid, {
    id: 'clockwork-corvid',
    name: 'Cogwheel Corvids',
    intro: {
      style:
        'Hides a plot or two every turn and flips them all in its next one. Even it does not know which they are.',
      difficulty: 'Scores fast unless you remove its plots',
    },
    deciding: {
      [ACT]: 'following their board',
      'clockwork-corvid.flip': 'guessing what a plot is',
    },
    basics: basics(
      [
        'Flips every plot in its Birdsong. Each one scores 1 point for every plot that is then face up.',
        '11.4.4',
      ],
      ['Recruits and flips its plots, then battles, moves and places new ones.', '11.4'],
      [
        'Remove its plots, face up or down, before its next turn. But a face-down one deals an extra hit when you attack there.',
        '11.2.2',
      ],
    ),
    abilities: () => [
      { name: 'Nimble', text: 'Moves whoever rules.' },
      { name: 'Embedded Agents', text: 'Deals an extra hit when it defends at a hidden plot.' },
      surprises,
    ],
    sentence: cogwheels,
    parts: {
      plots: {
        text: 'Placed face down at random, so nobody knows which they are. In its next Birdsong it flips them all.',
        law: 'Rootbotics 11.7',
      },
    },
    columns: 'grid-cols-[6rem_9.5rem_12.75rem_minmax(0,1fr)_6rem]',
    State: CorvidState,
    Small: CorvidStrip,
  }),
  bot(cult, {
    id: 'clockwork-cult',
    name: 'Logical Lizards',
    intro: {
      style:
        'Your discards decide where it acts. Its warriors come back as acolytes, who convert your warriors and take over your buildings.',
      difficulty: 'Fights harder the more warriors you remove',
    },
    basics: basics(
      ['Scores every Evening for its gardens of the suit that is the order.', '8.6.1'],
      [
        'The most common suit in the Lost Souls is the order. Each acolyte pays for a conspiracy there, then the top cards bring warriors and gardens.',
        '8.4',
      ],
      [
        'Every time you remove its warriors, one of them becomes an acolyte. Go for its gardens instead.',
        '8.2.2',
      ],
    ),
    abilities: () => [
      {
        name: 'Pilgrims',
        text: 'Rules wherever it has a garden.',
      },
      { name: 'Robot Revenge', text: 'Whenever it loses warriors, one of them becomes an acolyte.' },
      surprises,
    ],
    piles: { lostSouls: 'Lost Souls', revealed: 'revealed cards' },
    discards: 'lostSouls',
    reveals: 'revealed',
    intoPile: cult.intoPile ?? {},
    ...(cult.boxed && { boxed: cult.boxed }),
    sentence: lizards,
    parts: {
      order: {
        text: 'The suit that most of the Lost Souls have when its turn begins, or bird on a tie. It acts in clearings of that suit.',
        law: 'Rootbotics 8.4.1',
      },
      acolytes: {
        text: 'Each one pays for a conspiracy in its Birdsong. One more comes whenever its warriors are removed outside of its turn.',
        law: 'Rootbotics 8.2.2',
      },
      conspiracies: {
        text: 'For each acolyte the marker moves on by a space, and it does what that space says.',
        law: 'Rootbotics 8.4.2',
      },
      gardens: {
        brief: `1 to 5 of a suit score ${GARDENS_TRACK.points.join(', ')}.`,
        text: 'Every Evening it scores its gardens of the suit that is the order, or its shortest track for a bird.',
        law: 'Rootbotics 8.6.1',
      },
      lostSouls: {
        text: 'Everything that is discarded lands here. The framed cards are on top: they are the next that it reveals, each for a warrior and a garden.',
        law: 'Rootbotics 8.2.4',
      },
    },
    columns: 'grid-cols-[5.5rem_10rem_13.5rem_minmax(0,1fr)_6.5rem]',
    Order: LizardOrder,
    suitIn: (seat) => (seat.summary as unknown as ClockworkCultSummary).suit,
    hasShortDaylight: true,
    State: LizardState,
    Small: LizardStrip,
    Next: LizardNext,
  }),
  bot(riverfolk, {
    id: 'clockwork-riverfolk',
    name: 'Riverfolk Robots',
    intro: {
      style:
        'Sells you cards, boats and fighters, and scores for what you paid. If nobody buys anything, it attacks everyone.',
      difficulty: 'As strong as the others make it',
    },
    deciding: {
      [ACT]: 'following their board',
      'clockwork-riverfolk.services': 'deciding whether to buy services',
    },
    ...(riverfolk.forOthers && { forOthers: riverfolk.forOthers }),
    market: 'market',
    basics: basics(
      ['Scores for the warriors of whoever has paid it the most, 1 point each.', '9.6.1'],
      ['Places a trade post, recruits in the clearings of its suit, and scores its payments.', '9.5'],
      [
        'Buy at least something: with no payments it turns to Protectionism, scores, and battles everywhere.',
        '9.2.4',
      ],
    ),
    abilities: () => [
      {
        name: 'For Sale',
        text: 'At the start of your Birdsong, you may buy 1 service, and 1 more for each clearing with a trade post and pieces of yours.',
      },
      surprises,
    ],
    piles: { market: 'Market' },
    intoPile: { market: { did: 'added', end: ' to the Market' } },
    sentence: robots,
    kept: paid,
    parts: {
      market: {
        text: 'Always five open cards at the start of its Daylight. The rightmost one is its order card, and the leftmost one leaves every Evening.',
        law: 'Rootbotics 9.2.1',
      },
      services: {
        brief:
          'One, and one more for each clearing with a trade post and your pieces. Costs 2 warriors, 3 from 10 points, 4 from 20.',
        text: 'Bought at the start of your turn: one, and one more for each trade post where you have pieces. A service costs 2 warriors, 3 from 10 points on and 4 from 20 points on.',
        law: 'Rootbotics 9.2.3',
      },
      payments: {
        text: 'Every Evening it scores 1 point for each warrior of whoever has the most here, and returns them. If it is empty, the Riverfolk turn to Protectionism.',
        law: 'Rootbotics 9.6.1',
      },
      posts: {
        brief: 'Remove one to get back half of what you paid.',
        text: 'A removed trade post comes back to its board, and half of what the remover has paid goes back to them.',
        law: 'Rootbotics 9.2.2',
      },
    },
    Order: Prices,
    suitIn: (seat) => suitOf(marketOf(seat).at(-1)),
    columns: 'grid-cols-[7rem_10.25rem_12.75rem_minmax(0,1fr)_6rem]',
    State: RobotState,
    Small: RobotStrip,
  }),
];
/** What isn't a special action. */
const SHORT: Record<string, string> = { arbiter: 'Defenders where he is can roll more hits' };
const nameOf = (character: string) =>
  charactersOf('clockwork-vagabot').find((x) => x.id === character)?.name ?? null;
