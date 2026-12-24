import type { Item } from '../../core/types.ts';

export const WARLORD = 'warlord';
export const STRONGHOLD = 'stronghold';
export const MOB = 'mob';

/** Law 14.2.4: which items lie on which track, up to four on each. */
export const TRACKS = {
  command: ['boot', 'bag', 'coins'],
  prowess: ['hammer', 'tea', 'sword', 'crossbow'],
} as const satisfies Record<string, Item[]>;
export type Track = keyof typeof TRACKS;
export const TRACK_LENGTH = 4;
/** Law 14.2.4.2, by the number of items on the track. */
export const STRENGTH = [1, 2, 2, 3, 4];
export const trackOf = (item: Item): Track =>
  TRACKS.command.some((x) => x === item) ? 'command' : 'prowess';

/** Law 14.7, in the order of the reference. A mood can't be chosen while its item is in the Hoard (14.4.4). */
export const MOODS = {
  bitter: { name: 'Bitter', item: 'hammer' },
  grandiose: { name: 'Grandiose', item: 'tea' },
  jubilant: { name: 'Jubilant', item: 'boot' },
  lavish: { name: 'Lavish', item: null },
  relentless: { name: 'Relentless', item: 'bag' },
  rowdy: { name: 'Rowdy', item: 'coins' },
  stubborn: { name: 'Stubborn', item: 'crossbow' },
  wrathful: { name: 'Wrathful', item: 'sword' },
} as const satisfies Record<string, { name: string; item: Item | null }>;
export type Mood = keyof typeof MOODS;
export const MOOD_IDS = Object.keys(MOODS) as Mood[];

/** Law 14.6.2: points for oppressing this many clearings. */
export const oppressionPoints = (clearings: number): number =>
  clearings >= 6 ? 4 : clearings === 5 ? 3 : clearings >= 3 ? 2 : clearings >= 1 ? 1 : 0;
