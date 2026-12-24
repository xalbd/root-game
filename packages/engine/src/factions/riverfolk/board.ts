import type { Crafter, Game } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { clearingsOf, inSupply, tokensAt } from '../../rules/queries.ts';
import { TRACK } from './funds.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export const POSTS_PER_SUIT = 3;

/*
 * Printed on the faction board. Transcribed from haunt-roll-fail (https://github.com/haunt-roll-fail/haunt-roll-fail,
 * MIT License), root/faction-trader.scala, and Learning to Play p. 5. Not yet checked against a physical copy.
 */
/** Under every trade post (Law 11.5.6.3). */
export const POST_POINTS = 2;
/** The spaces of each Services track (Law 11.2.6.1). */
export const COSTS = [1, 2, 3, 4];

export type Service = 'card' | 'boats' | 'mercenaries';
export const SERVICES: Service[] = ['card', 'boats', 'mercenaries'];
export const SERVICE_NAMES: Record<Service, string> = {
  card: 'Hand Card',
  boats: 'Riverboats',
  mercenaries: 'Mercenaries',
};

export const postName = (suit: Suit) => `post-${suit}` as const;
export const isPost = (name: string): boolean => SUITS.some((suit) => postName(suit) === name);
export const hasPost = (g: Game, seat: Seat, at: ClearingId): boolean =>
  SUITS.some((suit) => tokensAt(g, at, seat, postName(suit)) > 0);
export const postsOf = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => hasPost(g, seat, at));

/** Law 11.2.5.1: a removed post never comes back, so what is missing from the track stays empty. */
export const emptySpaces = (g: Game, seat: Seat, suit: Suit): number =>
  POSTS_PER_SUIT - inSupply(g, seat, postName(suit));

/** Law 11.5.3: every empty space of the Trade Posts tracks. */
export const craftSpaces = (g: Game, seat: Seat): Crafter[] =>
  SUITS.flatMap((suit) =>
    Array.from({ length: emptySpaces(g, seat, suit) }, (_, i) => ({
      id: `${TRACK[suit]}:${i}`,
      suits: [suit],
    })),
  );
