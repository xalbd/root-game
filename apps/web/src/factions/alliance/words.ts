import type { AllianceEvent, FactionEvent } from '@root/engine';
import type { Words } from '../types.ts';

export function sentence(event: FactionEvent, { seat, player, clearing }: Words): string {
  const e = event as AllianceEvent;
  switch (e.type) {
    case 'outrage':
      return `Outrage in ${clearing(e.at)}: ${player(e.payer)} owes ${seat} a matching card.`;
    case 'revolt':
      return `${seat} started a revolt in ${clearing(e.at)}!`;
    default:
      return e satisfies never;
  }
}
