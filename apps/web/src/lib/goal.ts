import { type CardSuit, type ClearingId, mapFor, type PlayerView, type SeatView } from '@root/engine';
import { type Names, suitName } from './names.ts';

/** `ruled` are the clearings that bring the player closer. */
export interface Goal {
  short: string;
  progress: string;
  isMet: boolean;
  text: string;
  ruled: ClearingId[];
}

/** What has to be ruled to win by dominance. */
export const dominanceNeeds = (suit: CardSuit): string =>
  suit === 'bird'
    ? 'two opposite corners'
    : suit === 'frog'
      ? 'two enclaves on the river'
      : `three ${suit} clearings`;

/**
 * Whether a player still has a score. Someone who plays for dominance hasn't (Law 3.3.1), unless a card lets them keep
 * it. They have both a score and a goal.
 */
export const isScoring = ({ victory }: Pick<SeatView, 'victory'>): boolean =>
  victory.type === 'points' || (victory.type === 'dominance' && !!victory.keepsScore);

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
    const pairs = mapFor(view.mapId, view.terrain).opposites.map((pair) => pair.filter(rules));
    const most = Math.max(...pairs.map((ruled) => ruled.length));
    return {
      short: 'Corners',
      progress: `${most} of 2`,
      isMet: most === 2,
      text: 'Wins by ruling two opposite corners at the start of their Birdsong',
      ruled: pairs.filter((ruled) => ruled.length === most).flat(),
    };
  }
  const { suit } = victory;
  const ruled = view.clearings
    .filter((c) => (c.suits ?? [c.suit]).includes(suit) && c.ruler === seat.seat)
    .map((c) => c.id);
  if (suit === 'frog') {
    // Law 16.2.2.1. Only an enclave makes a frog clearing.
    const river = mapFor(view.mapId, view.terrain).rivers.flat();
    const enclaves = ruled.filter((id) => river.includes(id));
    return {
      short: 'River',
      progress: `${enclaves.length} of 2`,
      isMet: enclaves.length >= 2,
      text: 'Wins by ruling two enclaves on the river at the start of their Birdsong',
      ruled: enclaves,
    };
  }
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
