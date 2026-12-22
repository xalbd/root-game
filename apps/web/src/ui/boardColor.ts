import type { SeatView } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** What a faction's board is printed on. */
export const boardColor = (seat: SeatView) => ({
  backgroundColor: `var(--color-board-${factionUi(seat.faction).color})`,
});
