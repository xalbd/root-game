import { type FactionEvent, type KeepersEvent, RELICS, type Relic, type Slot } from '@root/engine';
import type { Words } from '../types.ts';

/** The columns of the Retinue. `short` is for where there is little room. `does` is as short as on the printed board. */
export const SLOTS: Record<Slot, { name: string; short: string; does: string }> = {
  move: { name: 'Move', short: 'Move', does: 'move' },
  delve: { name: 'Battle, delve', short: 'Delve', does: 'battle, then delve' },
  recover: { name: 'Move, recover', short: 'Recover', does: 'move or recover' },
};
export const SLOT_IDS = Object.keys(SLOTS) as Slot[];
export const RELIC_NAMES: Record<Relic, { one: string; many: string }> = {
  figure: { one: 'a figure', many: 'figures' },
  tablet: { one: 'a tablet', many: 'tablets' },
  jewelry: { one: 'jewelry', many: 'jewelry' },
};

export function sentence(event: FactionEvent, { seat, card }: Words): string | null {
  const e = event as KeepersEvent;
  switch (e.type) {
    case 'recovered':
      return `${seat} recovered ${RELIC_NAMES[e.relic].one} worth ${e.value}.`;
    case 'retainerMoved':
      return e.to === null
        ? `${seat} lost a Faithful Retainer, who was in their ${SLOTS[e.from].name} column.`
        : `${seat} shifted a Faithful Retainer to their ${SLOTS[e.to].name} column.`;
    case 'acted':
      return `${seat} used ${e.card ? card(e.card) : 'a Faithful Retainer'} to ${SLOTS[e.slot].does}.`;
    // That the token was turned over says it.
    default:
      return null;
  }
}
export const notable = (event: FactionEvent): string | null => {
  const e = event as KeepersEvent;
  return e.type === 'recovered' ? `Recovered ${RELIC_NAMES[e.relic].one} worth ${e.value}` : null;
};

export const totalOf = (values: Record<Relic, number[]>) =>
  RELICS.reduce((n, relic) => n + values[relic].length, 0);
