import type { CouncilEvent, FactionEvent, PublicEvent } from '@root/engine';
import { count, warriors } from '../../lib/names.ts';
import type { Words } from '../types.ts';

export function sentence(event: FactionEvent, { seat, player, clearing }: Words): string | null {
  const e = event as CouncilEvent;
  switch (e.type) {
    case 'entreated':
      return `${player(e.by)} entreated ${seat} to close the assembly in ${clearing(e.at)}.`;
    case 'empowered':
      return e.removed === 0
        ? `${seat} rolled a ${e.die} to empower the assembly in ${clearing(e.at)}, and nobody leaves it.`
        : `${seat} rolled a ${e.die} to empower the assembly in ${clearing(e.at)}: ${warriors(e.removed)} ${e.removed === 1 ? 'leaves' : 'leave'} it.`;
    default:
      return null;
  }
}

export function kept(
  events: Extract<PublicEvent, { type: 'warriorsKept' }>[],
  { seat }: Words,
): string | null {
  const total = events.reduce((n, e) => n + e.count, 0);
  const loyalists = count(total, 'Loyalist');
  // Where they went follows, if they were placed.
  return events[0]?.from === null ? `${seat} gained ${loyalists}.` : `${loyalists} left ${seat}'s board.`;
}
