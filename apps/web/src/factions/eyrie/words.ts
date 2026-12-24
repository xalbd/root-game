import type { Column, EyrieEvent, EyrieSummary, FactionEvent, Leader } from '@root/engine';
import type { Words } from '../types.ts';

export const COLUMNS: Record<Column, string> = {
  recruit: 'Recruit',
  move: 'Move',
  battle: 'Battle',
  build: 'Build',
};

/** Rules in our own words. */
export const LEADERS: Record<Leader, { name: string; ability: string; viziers: [Column, Column] }> = {
  builder: {
    name: 'Builder',
    ability: 'Scores the full points for crafting items.',
    viziers: ['recruit', 'move'],
  },
  charismatic: {
    name: 'Charismatic',
    ability: 'Must place two warriors per Recruit card.',
    viziers: ['recruit', 'battle'],
  },
  commander: {
    name: 'Commander',
    ability: 'Deals one extra hit when attacking.',
    viziers: ['move', 'battle'],
  },
  despot: {
    name: 'Despot',
    ability: 'Scores 1 more for battles that remove buildings or tokens.',
    viziers: ['move', 'build'],
  },
};

const ORDERS: Record<Column, (where: string) => string> = {
  recruit: (where) => `recruit at a roost in ${where}`,
  move: (where) => `move from ${where}`,
  battle: (where) => `battle in ${where}`,
  build: (where) => `build a roost in ${where} you rule`,
};

/** Orders of later columns that can't be carried out as things stand, while there is time to do something about it. */
export function doomedText({ decree, current }: EyrieSummary): string | null {
  if (!current) return null;
  const columns = Object.keys(ORDERS) as Column[];
  const later = columns.slice(columns.indexOf(current) + 1);
  const doomed = later.flatMap((column) => {
    const suits = [...new Set(decree[column].filter((o) => o.stuck).map((o) => o.suit))];
    // Where a suit has to become possible, so does any clearing.
    const named = suits.filter((suit) => suit !== 'bird');
    if (suits.length === 0) return [];
    return ORDERS[column](named.length > 0 ? `a ${named.join(' or ')} clearing` : 'any clearing');
  });
  if (doomed.length === 0) return null;
  return `Coming up, but not possible yet: ${doomed.join(', ')}. Prepare for it, or you fall into turmoil.`;
}

export function sentence(event: FactionEvent, { seat, card }: Words): string {
  const e = event as EyrieEvent;
  switch (e.type) {
    case 'leaderChosen':
      return `${seat} chose the ${LEADERS[e.leader].name} as their leader.`;
    case 'leaderDeposed':
      return `${seat}'s ${LEADERS[e.leader].name} was deposed.`;
    case 'newClutch':
      return `All four of ${seat}'s leaders can be chosen again.`;
    case 'orderCarriedOut':
      return `Decree, ${COLUMNS[e.column]}: ${e.card ? card(e.card) : 'Loyal Vizier'}.`;
    case 'turmoil':
      return `${seat} could not carry out ${e.card ? card(e.card) : 'a Loyal Vizier'} in the ${COLUMNS[e.column]} column, and fell into turmoil!`;
    default:
      return e satisfies never;
  }
}
