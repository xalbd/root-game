import {
  CHARACTERS,
  type Character,
  type FactionEvent,
  type Relationship,
  type VagabondEvent,
} from '@root/engine';
import { itemsInText, join } from '../../lib/names.ts';
import type { Words } from '../types.ts';

/** In the order of the chart. */
export const RELATIONSHIPS: Record<Relationship, string> = {
  hostile: 'Hostile',
  indifferent: 'Indifferent',
  friendly1: 'Friendly 1',
  friendly2: 'Friendly 2',
  allied: 'Allied',
};

/** What it takes: this item, any one, any two, or a card. */
type Cost = 'torch' | 'sword' | 'any' | '2' | 'card';
/** Special actions in our own words: a few for small places, and all of it. */
export const SPECIAL: Record<
  Character,
  { name: string; short: string; text: string; law: string; cost: Cost }
> = {
  thief: {
    name: 'Steal',
    short: 'Takes a random card from a player here',
    text: 'Takes a random card from a player with pieces in the same clearing.',
    law: '26.1.2',
    cost: 'torch',
  },
  tinker: {
    name: 'Day Labor',
    short: 'Takes a matching card from the discard pile',
    text: "Takes a card of the clearing's suit or a bird from the discard pile.",
    law: '26.2.2',
    cost: 'torch',
  },
  ranger: {
    name: 'Hideout',
    short: 'Repairs three items and ends Daylight',
    text: 'Repairs three items, and Daylight ends.',
    law: '26.3.2',
    cost: 'torch',
  },
  vagrant: {
    name: 'Instigate',
    short: 'Forces a player here to attack another',
    text: 'Forces a player in the same clearing to attack another one there. Buildings and tokens that are removed score for the Vagrant.',
    law: '26.4.2',
    cost: 'torch',
  },
  arbiter: {
    name: 'Protector',
    short: 'Lends swords to whoever is attacked here, and scores 1 point',
    text: 'Whoever is attacked in the same clearing may enlist the Arbiter. That scores the Arbiter 1 point, and the defender can roll as many more hits as the Arbiter has undamaged swords.',
    law: '26.5.2',
    cost: 'sword',
  },
  scoundrel: {
    name: 'Scorched Earth',
    short: 'Removes all enemy pieces here, and closes the clearing for good',
    text: 'Removes all enemy pieces in the same clearing. The torch stays there for good, and nothing can be placed or moved there any more.',
    law: '26.6.2',
    cost: 'torch',
  },
  adventurer: {
    name: 'Improvise',
    short: 'Completes a quest with a wrong item, once per turn',
    text: 'Once per turn, completes a quest with any item in place of one that is missing. That item is damaged.',
    law: '26.7.2',
    cost: 'any',
  },
  harrier: {
    name: 'Glide',
    short: 'Moves to any clearing on the map',
    text: 'Moves alone to any clearing on the map, without boots.',
    law: '26.8.2',
    cost: 'torch',
  },
  ronin: {
    name: 'Swift Strike',
    short: 'Deals an extra hit in battle for a sword',
    text: 'After the roll in battle, exhausts a sword to deal an extra hit.',
    law: '26.9.2',
    cost: 'sword',
  },
  cheat: {
    name: 'Con',
    short: 'Completes a quest with any two items, once per turn',
    text: 'Once per turn, completes a quest with any two items. The quest then goes back into the quest deck.',
    law: '26.10.2',
    cost: '2',
  },
  gladiator: {
    name: 'Duel',
    short: 'Damages an item to remove a warrior and draw a card',
    text: 'Exhausts and damages any item to remove an enemy warrior from the same clearing and draw a card. Nobody turns hostile for it.',
    law: '26.11.2',
    cost: 'any',
  },
  jailor: {
    name: 'Coerce',
    short: 'Uses a card as any item, once per turn, but loses a point',
    text: "Once per turn, a card of the clearing's suit or a bird counts as any item, to act or to pay for services of the Riverfolk. It costs 1 point afterwards.",
    law: '26.12.2',
    cost: 'card',
  },
};
/** Where the Arbiter and the Ronin have nothing to choose in their own turn, their name stands for it. */
/** Where the whole name has no room. */
export const specialLabel = (character: Character): string =>
  character === 'scoundrel' ? 'Scorch' : SPECIAL[character].name;
/** Swift Strike is offered in battles, like the effects of cards. */
export const specialAction = (character: Character): string =>
  character === 'ronin' ? 'use:faction' : (CHARACTERS[character].action ?? character);

export function sentence(event: FactionEvent, { seat, player }: Words): string | null {
  const e = event as VagabondEvent;
  switch (e.type) {
    case 'characterChosen': {
      const { name, items } = CHARACTERS[e.character];
      return `${seat} plays the ${name}, with ${join(itemsInText(items))}.`;
    }
    case 'relationshipChanged':
      return e.status === 'hostile'
        ? `${player(e.seat)} turned hostile to ${seat}.`
        : `${seat}'s relationship with ${player(e.seat)} is now ${RELATIONSHIPS[e.status]}.`;
    case 'questsShared':
      return `${seat} shares the quests of ${player(e.with)}.`;
    // The card that was given already says it.
    case 'aided':
    case 'aidsExpired':
    // The name of the action stands in front of what it does.
    case 'specialUsed':
    case 'coerced':
    case 'coercedUsed':
      return null;
    default:
      return e satisfies never;
  }
}
