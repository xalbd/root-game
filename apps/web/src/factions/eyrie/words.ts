import type { Column, EyrieEvent, FactionEvent, Leader } from '@root/engine';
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
    ability: 'Must place two warriors instead of one for each Recruit card.',
    viziers: ['recruit', 'battle'],
  },
  commander: {
    name: 'Commander',
    ability: 'Deals one extra hit when attacking.',
    viziers: ['move', 'battle'],
  },
  despot: {
    name: 'Despot',
    ability: 'Scores one extra point for a battle that removes any enemy buildings or tokens.',
    viziers: ['move', 'build'],
  },
};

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
