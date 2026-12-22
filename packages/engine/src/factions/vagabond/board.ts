import type { Item } from '../../core/types.ts';

/** From one space of the Relationships chart to the next, and Hostile beside it (Law 9.2.9). */
export type Relationship = 'indifferent' | 'friendly1' | 'friendly2' | 'allied' | 'hostile';
export type Character = 'thief' | 'tinker' | 'ranger';

/*
 * Printed on the faction board and the character cards. docs/check lists the same for comparing with a real copy.
 * Starting items are transcribed from haunt-roll-fail (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License),
 * root/faction-hero.scala.
 */

/** Law 9.2.9.1: aids needed in one turn, and what moving there scores. */
export const STEPS: Partial<Record<Relationship, { to: Relationship; aids: number; points: number }>> = {
  indifferent: { to: 'friendly1', aids: 1, points: 1 },
  friendly1: { to: 'friendly2', aids: 2, points: 2 },
  friendly2: { to: 'allied', aids: 3, points: 2 },
};
/** Law 9.2.9.2.1. */
export const POINTS_FOR_AIDING_ALLY = 2;

export type SpecialAction = 'steal' | 'dayLabor' | 'hideout';
export const CHARACTERS: Record<
  Character,
  { name: string; brief: string; items: Item[]; action: SpecialAction }
> = {
  thief: { name: 'Thief', brief: 'steals cards', items: ['boot', 'torch', 'tea', 'sword'], action: 'steal' },
  tinker: {
    name: 'Tinker',
    brief: 'takes discarded cards',
    items: ['boot', 'torch', 'bag', 'hammer'],
    action: 'dayLabor',
  },
  ranger: {
    name: 'Ranger',
    brief: 'hides and repairs items',
    items: ['boot', 'torch', 'crossbow', 'sword'],
    action: 'hideout',
  },
};
