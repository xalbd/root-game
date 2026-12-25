import type { AutomatonSummary, VagabotEvent, VagabotSummary } from '@root/engine';
import type { ComponentType } from 'react';
import type { Rule } from '../../lib/basics.ts';
import { count } from '../../lib/names.ts';
import { alliance } from '../alliance/index.ts';
import { eyrie } from '../eyrie/index.ts';
import { marquise } from '../marquise/index.ts';
import type { FactionUi, PanelProps } from '../types.ts';
import { vagabond } from '../vagabond/index.ts';
import { botBoard } from './Board.tsx';
import { changesOf, charactersOf } from './choice.ts';
import { BotDetails } from './Details.tsx';
import { parts } from './parts.ts';
import { AllianceState, EyrieState, MarquiseState, VagabotState } from './States.tsx';
import { AllianceStrip, botStrip, EyrieStrip, MarquiseStrip, VagabotStrip } from './Strip.tsx';
import { nextStep, SPECIALS } from './turns.ts';

const ORDER = 'orders';
const ACT = 'clockwork.act';
type Own = Pick<FactionUi, 'id' | 'name' | 'abilities' | 'intro'> &
  Partial<FactionUi> & {
    State: ComponentType<PanelProps>;
    Small: ComponentType<PanelProps>;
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
    columns = 'grid-cols-[6.5rem_10rem_14rem_minmax(0,1fr)_6.75rem]',
    hasShortDaylight = false,
    ...own
  }: Own,
): FactionUi {
  const { color, figure, wooden, hasBack, motif, pieces } = like;
  return {
    color,
    figure,
    ...(wooden && { wooden }),
    ...(hasBack && { hasBack }),
    ...(motif && { motif }),
    pieces,
    isBot: true,
    deciding: { [ACT]: 'following their board' },
    actions: {},
    next: (kind, summary) => (kind === ACT ? nextStep(summary as AutomatonSummary) : null),
    more: (summary) =>
      changesOf(own.id, summary as AutomatonSummary).map(({ name, text }) => ({ name, text })),
    sentence: () => null,
    Board: botBoard(State, columns, hasShortDaylight),
    Strip: botStrip(Small),
    Details: BotDetails,
    ...own,
    parts: { ...parts, ...own.parts },
    piles: { [ORDER]: 'order card', ...own.piles },
    intoPile: { [ORDER]: { did: 'revealed as order card', end: '' }, ...own.intoPile },
  };
}

type Said = [text: string, law: string];
const basics = (points: Said, turn: Said, tip: Said): Rule[] =>
  Object.entries({ 'Its points': points, 'Its turn': turn, 'Good to know': tip }).map(
    ([title, [text, law]]) => ({ title, text, law: `Rootbotics ${law}` }),
  );
const surprises = { name: 'Hates surprises', text: "Ambush cards can't be played against it" };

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
    abilities: () => [{ name: 'The Keep', text: 'Only it can place pieces there' }, surprises],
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
      { name: 'Lords of the Forest', text: 'Rules a clearing when tied for most' },
      surprises,
    ],
    piles: { fox: 'fox column', mouse: 'mouse column', rabbit: 'rabbit column', bird: 'bird column' },
    sentence: (e, { seat }) =>
      e.type === 'viziersTucked'
        ? `${seat} started their Decree with ${e.count === 1 ? 'a Loyal Vizier' : `${e.count} Loyal Viziers`}.`
        : null,
    parts: {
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
      { name: 'Automated Ambush', text: 'Deals an extra hit when its warriors defend' },
      {
        name: 'Automated Outrage',
        text: 'Moving into sympathy or removing it costs a card, or gives a point',
      },
    ],
    parts: {
      bases: {
        text: 'Each comes from a revolt and recruits a warrior every Evening.',
        law: 'Rootbotics 6.6.2',
      },
      sympathy: {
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
      const nimble = { name: 'Nimble', text: 'Moves no matter who rules' };
      return who ? [nimble, { name: who.name, text: SPECIALS[character] ?? who.text }] : [nimble];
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
    columns: 'grid-cols-[5.75rem_9.75rem_11rem_minmax(0,1fr)_6rem]',
  }),
];
const nameOf = (character: string) =>
  charactersOf('clockwork-vagabot').find((x) => x.id === character)?.name ?? null;
