import type { PlayerView, Seat, SeatView } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { goalOf, isScoring } from './goal.ts';
import { undoneVersions } from './log.ts';
import type { Names } from './names.ts';

/** Where a player's points came from over the whole game, most first. What cost them points is at the end. */
export function pointsBySource(log: PublicLogEntry[], seat: Seat): { source: string; points: number }[] {
  const undone = undoneVersions(log);
  const scored = log
    .flatMap((e) => ('events' in e && !undone.has(e.version) ? e.events : []))
    .flatMap((e) => (e.type === 'scored' && e.seat === seat ? [e] : []));
  return [...Map.groupBy(scored, (e) => e.reason)]
    .map(([source, all]) => ({ source, points: all.reduce((n, e) => n + e.points, 0) }))
    .toSorted((a, b) => b.points - a.points);
}

/** What a player ended with. Someone who plays for dominance has no score any more (Law 3.3.1). */
export function resultOf(seat: SeatView, view: PlayerView, names: Names): string {
  const goal = goalOf(seat, view, names);
  const won = view.winners.includes(seat.seat);
  // Whoever has a score and a goal shows what they won by.
  if (!goal || (isScoring(seat) && (!won || seat.score >= view.targetScore))) return `${seat.score}`;
  if (seat.victory.type !== 'dominance') return goal.short;
  const { suit } = seat.victory;
  const what =
    suit === 'bird' ? 'opposite corners' : suit === 'frog' ? 'enclaves on the river' : `${suit} clearings`;
  // "4 of 3" says nothing.
  return `${goal.isMet ? goal.ruled.length : goal.progress} ${what}`;
}

/** How the game was won: by points, or by a dominance card, perhaps with an ally. */
export function wonBy(view: PlayerView, names: Names): string {
  const winners = view.seats.filter((s) => view.winners.includes(s.seat));
  const dominant = winners.find(
    (s) => s.victory.type === 'dominance' && !(isScoring(s) && s.score >= view.targetScore),
  );
  if (!dominant) {
    const scorer = winners.find(isScoring);
    return `With ${scorer?.score ?? 0} points`;
  }
  const goal = goalOf(dominant, view, names);
  return `By dominance (${goal?.short})`;
}
