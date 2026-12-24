import type { CultEvent, FactionEvent, Suit } from '@root/engine';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export const GARDENS = { fox: 'garden-fox', rabbit: 'garden-rabbit', mouse: 'garden-mouse' } as const;
const ANIMALS: Record<Suit, string> = { fox: 'Foxes', rabbit: 'Rabbits', mouse: 'Mice' };

export function sentence(event: FactionEvent): string {
  const e = event as CultEvent;
  return `${ANIMALS[e.suit]} are the ${e.hated ? 'Hated Outcast' : 'Outcast'} now.`;
}
