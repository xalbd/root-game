import type { PlayerView, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { goalOf } from './goal.ts';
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

/** How the game was won: by points, or by a dominance card, perhaps with an ally. */
export function wonBy(view: PlayerView, names: Names): string {
  const winners = view.seats.filter((s) => view.winners.includes(s.seat));
  const dominant = winners.find((s) => s.victory.type === 'dominance');
  if (!dominant) {
    const scorer = winners.find((s) => s.victory.type === 'points');
    return `With ${scorer?.score ?? 0} points`;
  }
  const goal = goalOf(dominant, view, names);
  return `By dominance (${goal?.short})`;
}
