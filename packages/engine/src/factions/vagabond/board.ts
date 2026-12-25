import type { FactionId, Item } from '../../core/types.ts';

/** Two can play together (Law 9.7). They only differ in their piece. */
export const VAGABONDS: FactionId[] = ['vagabond', 'vagabond-2'];

/** From one space of the Relationships chart to the next, and Hostile beside it (Law 9.2.9). */
export type Relationship = 'indifferent' | 'friendly1' | 'friendly2' | 'allied' | 'hostile';
export type Character =
  | 'thief'
  | 'tinker'
  | 'ranger'
  | 'vagrant'
  | 'arbiter'
  | 'scoundrel'
  | 'adventurer'
  | 'harrier'
  | 'ronin'
  | 'cheat'
  | 'gladiator'
  | 'jailor';

/*
 * Printed on the faction board and the character cards. The first three characters were checked against a physical copy,
 * the others against Leder's pictures of the cards.
 */

/** Law 9.2.9.1: aids needed in one turn, and what moving there scores. */
export const STEPS: Partial<Record<Relationship, { to: Relationship; aids: number; points: number }>> = {
  indifferent: { to: 'friendly1', aids: 1, points: 1 },
  friendly1: { to: 'friendly2', aids: 2, points: 2 },
  friendly2: { to: 'allied', aids: 3, points: 2 },
};
/** Law 9.2.9.2.1. */
export const POINTS_FOR_AIDING_ALLY = 2;

/** The actions of their own that need a menu. The Arbiter and the Ronin have theirs in battle. */
export type SpecialAction =
  | 'steal'
  | 'dayLabor'
  | 'hideout'
  | 'instigate'
  | 'scorch'
  | 'improvise'
  | 'glide'
  | 'con'
  | 'duel'
  | 'coerce';
interface Card {
  name: string;
  brief: string;
  items: Item[];
  action?: SpecialAction;
}
/** Law 26, in its order. */
export const CHARACTERS: Record<Character, Card> = {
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
  vagrant: {
    name: 'Vagrant',
    brief: 'makes others fight each other',
    items: ['coins', 'torch', 'boot'],
    action: 'instigate',
  },
  arbiter: {
    name: 'Arbiter',
    brief: 'is paid to defend others',
    items: ['boot', 'torch', 'sword', 'sword'],
  },
  scoundrel: {
    name: 'Scoundrel',
    brief: 'burns a clearing down',
    items: ['boot', 'boot', 'torch', 'crossbow'],
    action: 'scorch',
  },
  adventurer: {
    name: 'Adventurer',
    brief: 'does quests with other items',
    items: ['boot', 'torch', 'hammer'],
    action: 'improvise',
  },
  harrier: {
    name: 'Harrier',
    brief: 'glides to any clearing',
    items: ['coins', 'torch', 'sword', 'crossbow'],
    action: 'glide',
  },
  ronin: { name: 'Ronin', brief: 'strikes once more', items: ['boot', 'boot', 'torch', 'sword'] },
  cheat: {
    name: 'Cheat',
    brief: 'does quests with any items',
    items: ['boot', 'tea', 'crossbow', 'torch'],
    action: 'con',
  },
  gladiator: {
    name: 'Gladiator',
    brief: 'duels for cards',
    items: ['boot', 'torch', 'hammer'],
    action: 'duel',
  },
  jailor: {
    name: 'Jailor',
    brief: 'uses cards as items',
    items: ['boot', 'crossbow', 'torch'],
    action: 'coerce',
  },
};
