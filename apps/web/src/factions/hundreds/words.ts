import { type FactionEvent, type HundredsEvent, MOODS, type Mood } from '@root/engine';
import type { Explained, Words } from '../types.ts';

/** What each mood does: a few words for the board, and all of it. */
export const MOOD_WORDS: Record<Mood, Explained & { short: string }> = {
  bitter: {
    short: 'In battle, trade mobs for warriors',
    text: 'In battle with your warlord, before the roll, remove mobs there and in clearings next to it. Each brings a warrior into the battle.',
    law: '14.7.1',
  },
  grandiose: {
    short: 'Advance first, then command',
    text: 'This turn you advance your warlord first, and command the Hundreds after that.',
    law: '14.7.2',
  },
  jubilant: {
    short: 'Incite at your warlord, then up to 4 more',
    text: 'After you incite a mob where your warlord is, roll the mob die up to four times to place more of them.',
    law: '14.7.3',
  },
  lavish: {
    short: 'Give up items for 2 warriors each',
    text: 'At the end of Birdsong, remove items from your Hoard for good. Each brings 2 warriors to your warlord.',
    law: '14.7.4',
  },
  relentless: {
    short: 'Move and battle, then one of them again',
    text: 'When you advance and both move and battle, you may then move or battle with your warlord once more.',
    law: '14.7.5',
  },
  rowdy: {
    short: 'Draw 1 more, or 2 more among 3 enemies',
    text: 'In the Evening, draw 1 more card. If there are 3 or more enemy pieces where your warlord is, draw 2 more instead.',
    law: '14.7.6',
  },
  stubborn: {
    short: 'In battle, ignore the first hit',
    text: 'In battle with your warlord, ignore the first hit you take.',
    law: '14.7.7',
  },
  wrathful: {
    short: 'Attack with 1 extra hit',
    text: 'When you attack with your warlord, deal 1 extra hit. Also when looting.',
    law: '14.7.8',
  },
};

export function sentence(event: FactionEvent, { seat, player }: Words): string | null {
  const e = event as HundredsEvent;
  switch (e.type) {
    case 'moodChosen':
      return `${seat}'s warlord is ${MOODS[e.mood].name.toLowerCase()} now.`;
    case 'looting':
      return e.from === null
        ? null
        : `${seat} came to loot ${player(e.from)}, so the attacker's die deals no hits.`;
    case 'mobRolled':
      return `The mob die showed a ${e.suit}.`;
    default:
      return null;
  }
}
