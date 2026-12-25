import type { FactionEvent } from '../../core/events.ts';
import { type Ctx, clearingAt, type Game } from '../../core/module.ts';
import type { ClearingId, HeldItem, Seat, Suit } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import {
  championAt,
  isEnemy,
  isHiredBy,
  isPresent,
  partiesOf,
  piecesAt,
  tokensAt,
} from '../../rules/queries.ts';
import { MOB, type Mood, STRENGTH, type Track, trackOf, WARLORD } from './board.ts';

/** `looting` is set during a battle in which they loot the defender (Law 14.2.5). */
export type Own = { mood: Mood; looting: Seat | null };
export type HundredsEvent =
  | { type: 'moodChosen'; mood: Mood }
  /** `from` is null when the battle is over. */
  | { type: 'looting'; from: Seat | null }
  | { type: 'mobRolled'; suit: Suit };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
export const hasMood = (g: Game, seat: Seat, mood: Mood): boolean => ownOf(g, seat).mood === mood;
export const say = (c: Ctx, seat: Seat, event: HundredsEvent) => c.emit({ type: 'faction', seat, event });

/** The items on one track, from left to right (Law 14.2.4). */
export const hoardOf = (g: Game, seat: Seat, track: Track): HeldItem[] =>
  seatOf(g, seat).items.filter((x) => trackOf(x.item) === track);
/** Law 14.2.4.2. */
export const strengthOf = (g: Game, seat: Seat, track: Track): number =>
  STRENGTH[hoardOf(g, seat, track).length] ?? 4;

export function warlordAt(g: Game, seat: Seat): ClearingId | null {
  const place = championAt(g, seat, WARLORD);
  return place && clearingAt(place);
}
export const hasMob = (g: Game, seat: Seat, at: ClearingId): boolean => tokensAt(g, at, seat, MOB) > 0;

/** Pieces of all enemies here, pawns too. Hired warriors count as one's own (FAQ on 14.6.2). */
export const enemyPieces = (g: Game, seat: Seat, at: ClearingId): number =>
  partiesOf(g)
    .filter((x) => isEnemy(g, seat, x) && isPresent(g, at, x))
    .reduce((sum, x) => {
      const groups = piecesAt(g, at, x);
      const theirs = groups.filter((p) => p.kind !== 'warrior' || !isHiredBy(g, x, seat));
      return sum + (groups.length === 0 ? 1 : theirs.reduce((n, p) => n + p.count, 0));
    }, 0);

export function evolve(own: Own, e: HundredsEvent): void {
  switch (e.type) {
    case 'moodChosen':
      own.mood = e.mood;
      return;
    case 'looting':
      own.looting = e.from;
      return;
    case 'mobRolled':
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
/** Everything lies open. */
export function redact(e: HundredsEvent): FactionEvent {
  switch (e.type) {
    case 'moodChosen':
    case 'looting':
    case 'mobRolled':
      return e;
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
export const reveals = (e: HundredsEvent): boolean => e.type === 'mobRolled';
