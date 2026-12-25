import type { RemovedGroup } from '../../core/events.ts';
import type { Ctx } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { enemyPiecesAt, removePieces } from '../../rules/pieces.ts';
import { mayChange } from '../../rules/queries.ts';

/** Rootbotics 11.8.1 */
const FROM_BOTS = 2;
/** Warriors first, and then as in a battle (Rootbotics 1.2.1). */
const TURN: Record<string, number> = { warrior: 0, token: 1, building: 2 };

/** Law 13.7.1. A Clockwork bot only loses two pieces, whoever the Corvids are (Rootbotics 11.8.1). */
export function blast(c: Ctx, seat: Seat, at: ClearingId) {
  if (!mayChange(c, seat, at)) return;
  const there = enemyPiecesAt(c, seat, at);
  const pieces = there.filter((p) => !isAutomaton(c, p.seat));
  for (const bot of new Set(there.map((p) => p.seat).filter((x) => isAutomaton(c, x)))) {
    let left = FROM_BOTS;
    const all = c
      .shuffle(there.filter((p) => p.seat === bot))
      .sort((a, b) => (TURN[a.kind] ?? 0) - (TURN[b.kind] ?? 0));
    for (const p of all) {
      const count = Math.min(left, p.count);
      left -= count;
      if (count > 0) pieces.push({ ...p, count });
    }
  }
  const removed = pieces.map((p): RemovedGroup => ({ ...p, at, by: seat }));
  removePieces(c, 'effect', removed, { by: seat, clearings: [at] });
}
