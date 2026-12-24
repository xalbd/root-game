import type { Game, Hooks } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { clearingsOf, suitsOf, tokensAt } from '../../rules/queries.ts';

/** The two sides of one token (Law 16.2.1). */
export const PEACEFUL = 'peaceful';
export const MILITANT = 'militant';
/** What crafts, whichever side is up. */
export const ENCLAVE = 'enclave';
export const ENCLAVE_COUNT = 12;
export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** Law 16.6.3: cards on top of the first, from this many Peaceful enclaves on. */
const DRAWS = [
  { from: 8, cards: 3 },
  { from: 4, cards: 2 },
  { from: 2, cards: 1 },
];

export const isPeaceful = (g: Game, seat: Seat, at: ClearingId): boolean =>
  tokensAt(g, at, seat, PEACEFUL) > 0;
export const isMilitant = (g: Game, seat: Seat, at: ClearingId): boolean =>
  tokensAt(g, at, seat, MILITANT) > 0;
export const hasEnclave = (g: Game, seat: Seat, at: ClearingId): boolean =>
  isPeaceful(g, seat, at) || isMilitant(g, seat, at);
export const peacefulOf = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => isPeaceful(g, seat, at));
export const militantOf = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => isMilitant(g, seat, at));
export const enclavesLeft = (g: Game, seat: Seat): number =>
  ENCLAVE_COUNT - peacefulOf(g, seat).length - militantOf(g, seat).length;

/** Peaceful enclaves in clearings of a suit. */
export const peacefulIn = (g: Game, seat: Seat, suit: Suit): ClearingId[] =>
  peacefulOf(g, seat).filter((at) => suitsOf(g, at).includes(suit));
export const drawCount = (g: Game, seat: Seat): number =>
  1 + (DRAWS.find(({ from }) => peacefulOf(g, seat).length >= from)?.cards ?? 0);
/** Law 16.6.2, by suit. */
export const pointsBySuit = (g: Game, seat: Seat): Record<Suit, number> => ({
  fox: peacefulIn(g, seat, 'fox').length,
  rabbit: peacefulIn(g, seat, 'rabbit').length,
  mouse: peacefulIn(g, seat, 'mouse').length,
});

/** Law 16.2.1.1. */
export const suitsHere: NonNullable<Hooks['suitsHere']> = (g, { seat }, at, printed) =>
  isPeaceful(g, seat, at) ? [printed, 'frog'] : isMilitant(g, seat, at) ? ['frog'] : null;

/** Law 16.2.7. An enclave that is turned over is still the same piece. */
export const crafters = (g: Game, seat: Seat) =>
  clearingsOf(g)
    .filter((at) => hasEnclave(g, seat, at))
    .map((at) => ({ id: `${ENCLAVE}:${at}:0`, suits: suitsOf(g, at), at }));

/** For the cards that are about the Diaspora, whoever holds them. Null without them. */
export function diasporaIn(g: Game): Seat | null {
  const seat = g.s.seats.findIndex(({ faction }) => faction === 'diaspora');
  return seat < 0 ? null : seat;
}
