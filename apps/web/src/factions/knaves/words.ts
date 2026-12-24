import { CAPTAINS, type Captain, type FactionEvent, type KnavesEvent } from '@root/engine';
import { ITEMS_IN_TEXT, join } from '../../lib/names.ts';
import type { Explained, Words } from '../types.ts';

/** Whose picture is on the card of a Captain. Vagabonds of the same name have others. */
export const captainCard = (captain: Captain) => `captain-${captain}`;

/** What each Captain can do while they act: a few words for small places, and all of it (Law 23). */
export const CAPTAIN_WORDS: Record<Captain, Explained & { short: string }> = {
  thief: { short: 'Moves after a Filch', text: 'After you Filch, you may move the Thief.', law: '23.1.2' },
  tinker: { short: 'Draws after a Serve', text: 'After you Serve, draw 1 card.', law: '23.2.2' },
  ranger: {
    short: 'Any item to Assault, Skirmish or Nab, once',
    text: 'Once per turn, as an action, you may flip any item down to Assault, Skirmish or Nab.',
    law: '23.3.2',
  },
  vagrant: {
    short: 'Any item to Revel, Gift or Serve, once',
    text: 'Once per turn, as an action, you may flip any item down to Revel, Gift or Serve.',
    law: '23.4.2',
  },
  arbiter: {
    short: 'Assault: take 1 more hit to deal 1 more',
    text: 'In Assault battles, you may take 1 extra hit to deal 1 extra hit.',
    law: '23.5.2',
  },
  scoundrel: {
    short: 'Can Skirmish from a clearing',
    text: 'When you Skirmish, you may instead move from a clearing before the battle. If you do, do not ignore 1 hit.',
    law: '23.6.2',
  },
  adventurer: {
    short: 'Draws for acclaim at a ruin',
    text: 'After you place acclaim at a ruin, draw 1 card.',
    law: '23.7.2',
  },
  harrier: {
    short: 'Dashes up to three times',
    text: 'When you Dash, you may move the Harrier up to three times, ignoring rule.',
    law: '23.8.2',
  },
  ronin: {
    short: 'Moves before an Assault',
    text: 'When you Assault, the Ronin may move before the battle.',
    law: '23.9.2',
  },
  cheat: {
    short: 'Any two items for any action',
    text: 'As an action, you may flip two items down to take any item action.',
    law: '23.10.2',
  },
  gladiator: {
    short: 'Draws with every Assault',
    text: 'When you Assault, draw 1 card at the start of battle.',
    law: '23.11.2',
  },
  jailor: {
    short: 'Nab: deal 1 less hit to ignore 1',
    text: 'In Nab battles, you may deal 1 less hit to ignore 1 rolled hit you take.',
    law: '23.12.2',
  },
};

export function sentence(event: FactionEvent, { seat }: Words): string | null {
  const e = event as KnavesEvent;
  switch (e.type) {
    case 'captainChosen': {
      const { name, items } = CAPTAINS[e.captain];
      return `${seat} chose the ${name}, who brings ${join(items.map((item) => ITEMS_IN_TEXT[item]))}.`;
    }
    case 'readied':
      return `${seat} readied the ${CAPTAINS[e.captain].name}, who acts this turn.`;
    case 'retired':
      return `The ${CAPTAINS[e.captain].name} retires until all three Captains have acted.`;
    case 'tookItEasy':
      return `${seat} takes it easy: all three Captains can act again.`;
    // What it is called stands in front of the battle or the card.
    default:
      return null;
  }
}
