import { type ClearingId, getMap, type PlayerView, type SeatView, type Suit } from '@root/engine';
import { type Names, suitName } from './names.ts';

/** `ruled` are the clearings that bring the player closer. */
export interface Goal {
  short: string;
  progress: string;
  isMet: boolean;
  text: string;
  ruled: ClearingId[];
}

/** How far a player is towards winning by dominance (Law 3.3.1), or null for someone who scores points. */
export function goalOf(seat: SeatView, view: PlayerView, names: Names): Goal | null {
  const { victory } = seat;
  if (victory.type === 'points') return null;
  if (victory.type === 'coalition') {
    const ally = names.seat(victory.with);
    return { short: `With ${ally}`, progress: '', isMet: false, text: `Wins if ${ally} wins`, ruled: [] };
  }
  const rules = (id: string) => view.clearings.find((c) => c.id === id)?.ruler === seat.seat;
  if (victory.suit === 'bird') {
    const pairs = getMap(view.mapId).opposites.map((pair) => pair.filter(rules));
    const most = Math.max(...pairs.map((ruled) => ruled.length));
    return {
      short: 'Corners',
      progress: `${most} of 2`,
      isMet: most === 2,
      text: 'Wins by ruling two opposite corners at the start of their Birdsong',
      ruled: pairs.filter((ruled) => ruled.length === most).flat(),
    };
  }
  const suit: Suit = victory.suit;
  const ruled = view.clearings.filter((c) => c.suit === suit && c.ruler === seat.seat).map((c) => c.id);
  return {
    short: suitName(suit),
    progress: `${ruled.length} of 3`,
    isMet: ruled.length >= 3,
    text: `Wins by ruling three ${suit} clearings at the start of their Birdsong`,
    ruled,
  };
}

/** Who wins along with this player (Law 9.2.8). */
export const alliesOf = (seat: SeatView, view: PlayerView): SeatView[] =>
  view.seats.filter(({ victory }) => victory.type === 'coalition' && victory.with === seat.seat);
