import {
  type DuchyEvent,
  type FactionEvent,
  MINISTER_IDS,
  MINISTERS,
  type Minister,
  type MinisterRank,
} from '@root/engine';
import type { Explained, Words } from '../types.ts';

export const RANK_NAMES: Record<MinisterRank, string> = { squire: 'Squires', noble: 'Nobles', lord: 'Lords' };
export const ministersOf = (rank: MinisterRank): Minister[] =>
  MINISTER_IDS.filter((id) => MINISTERS[id].rank === rank);

/** What each does once a turn: a few words for the board, and all of it. */
export const DEEDS: Record<Minister, Explained & { short: string }> = {
  foremole: {
    short: 'Build with any card',
    text: 'Reveal any card to build a citadel or market in a clearing you rule, whatever its suit.',
    law: '12.5.2.1',
  },
  captain: { short: 'Battle', text: 'Battle once.', law: '12.5.2.2' },
  marshal: { short: 'Move', text: 'Move once.', law: '12.5.2.3' },
  brigadier: {
    short: '2 moves or 2 battles',
    text: 'Move up to twice, or battle up to twice.',
    law: '12.5.2.4',
  },
  banker: {
    short: 'Cards for points',
    text: 'Spend cards of one suit to score 1 point for each.',
    law: '12.5.2.5',
  },
  mayor: {
    short: 'Act as another',
    text: 'Do what any other squire or noble you have swayed does, even if they have acted.',
    law: '12.5.2.6',
  },
  duchess: {
    short: '+2 for 3 tunnels',
    text: 'Score 2 points if all three tunnels are on the map.',
    law: '12.5.2.7',
  },
  baron: { short: '+1 per market', text: 'Score 1 point for each market on the map.', law: '12.5.2.8' },
  earl: { short: '+1 per citadel', text: 'Score 1 point for each citadel on the map.', law: '12.5.2.9' },
};

export function sentence(event: FactionEvent, { seat }: Words): string {
  const e = event as DuchyEvent;
  const { name } = MINISTERS[e.minister];
  return e.type === 'swayed' ? `${seat} swayed the ${name}.` : `The ${name} left ${seat}, crown and all.`;
}
