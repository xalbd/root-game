import type { Option, SeatView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { Warning } from './choose.ts';

/** Undoing is free as long as nothing new came out, so only what can't be taken back is worth a second look. */
export const warningFor =
  (seat: SeatView | undefined): Warning =>
  (option) =>
    [reasonFor(seat, option), ...(option.consequences ?? [])].filter(Boolean).join(' ') || null;

function reasonFor(seat: SeatView | undefined, option: Option): string | null {
  const own = seat && factionUi(seat.faction).warning?.(option, seat);
  if (own) return own;
  if (option.causesTurmoil && option.action !== 'turmoil') return 'This makes you fall into turmoil.';
  if (option.action === 'battle') return "Dice decide it, so you can't simply take it back.";
  if (seat && factionUi(seat.faction).undoable?.includes(option.action)) return null;
  const { from, to } = option;
  const isGift = from?.at === 'hand' && to && 'seat' in to && to.seat !== from.seat;
  if (option.target !== undefined || isGift) return "You can't simply take this back.";
  return null;
}
