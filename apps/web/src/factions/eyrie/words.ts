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
export const leaderName = (id: unknown) => LEADERS[id as Leader]?.name ?? String(id);

export function sentence(e: FactionEvent, { seat, card }: Words): string | null {
  const column = COLUMNS[e.column as Column];
  const order = e.card === null ? 'a Loyal Vizier' : card(e.card as string);
  switch (e.type) {
    case 'leaderChosen':
      return `${seat} chose the ${leaderName(e.leader)} as their leader.`;
    case 'leaderDeposed':
      return `The ${leaderName(e.leader)} was deposed.`;
    case 'newClutch':
      return 'All four leaders can be chosen again.';
    case 'orderCarriedOut':
      return `Decree, ${column}: ${order}.`;
    case 'turmoil':
      return `${seat} could not ${column?.toLowerCase()} for ${order}, and fell into turmoil!`;
    default:
      return null;
  }
}
