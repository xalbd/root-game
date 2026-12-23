import {
  CHARACTERS,
  type Character,
  type FactionEvent,
  type Relationship,
  type VagabondEvent,
} from '@root/engine';
import { ITEMS_IN_TEXT, join } from '../../lib/names.ts';
import type { Words } from '../types.ts';

/** In the order of the chart. */
export const RELATIONSHIPS: Record<Relationship, string> = {
  hostile: 'Hostile',
  indifferent: 'Indifferent',
  friendly1: 'Friendly 1',
  friendly2: 'Friendly 2',
  allied: 'Allied',
};

/** Special actions in our own words. */
export const SPECIAL: Record<Character, { name: string; text: string }> = {
  thief: { name: 'Steal', text: 'Takes a random card from a player with pieces in the same clearing.' },
  tinker: {
    name: 'Day Labor',
    text: "Takes a card from the discard pile that is a bird or matches the clearing's suit.",
  },
  ranger: { name: 'Hideout', text: 'Repairs three items, and Daylight ends.' },
};

export function sentence(event: FactionEvent, { seat, player }: Words): string | null {
  const e = event as VagabondEvent;
  switch (e.type) {
    case 'characterChosen': {
      const { name, items } = CHARACTERS[e.character];
      return `${seat} plays the ${name}, with ${join(items.map((item) => ITEMS_IN_TEXT[item]))}.`;
    }
    case 'relationshipChanged':
      return e.status === 'hostile'
        ? `${player(e.seat)} turned hostile to ${seat}.`
        : `${seat}'s relationship with ${player(e.seat)} is now ${RELATIONSHIPS[e.status]}.`;
    // The card that was given already says it.
    case 'aided':
    case 'aidsExpired':
      return null;
    default:
      return e satisfies never;
  }
}
