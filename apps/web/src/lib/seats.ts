import type { FactionId, PlayerView, Seat } from '@root/engine';

/*
 * Whose pieces there are: the players in turn order, and after them the hirelings, whose pieces belong to seats of their
 * own (Law 22.3.3). `factionUi` has the look of both.
 */

export const seatsOf = ({ seats, hirelings = [] }: Pick<PlayerView, 'seats' | 'hirelings'>): Seat[] =>
  [...seats, ...hirelings].map((s) => s.seat);
export const factionsOf = ({
  seats,
  hirelings = [],
}: Pick<PlayerView, 'seats' | 'hirelings'>): FactionId[] => [
  ...seats.map((s) => s.faction),
  ...hirelings.map((h) => h.id),
];
/** What identifies the look of a player's or a hireling's pieces. Empty for neither. */
export const factionAt = (
  { seats, hirelings }: Pick<PlayerView, 'seats' | 'hirelings'>,
  seat: Seat | null,
): FactionId =>
  seats.find((s) => s.seat === seat)?.faction ?? hirelings?.find((h) => h.seat === seat)?.id ?? '';
