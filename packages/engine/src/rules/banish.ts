import type { Option } from '../core/decisions.ts';
import type { Battle, Ctx, Game } from '../core/module.ts';
import type { ClearingId } from '../core/types.ts';
import { targetKey } from './hits.ts';
import { inClearing, movePieces } from './pieces.ts';
import { adjacentTo, followersAt, whatForbidsLeaving } from './queries.ts';

/* Law 17.6.1.1: warriors that were hit move away together, to one clearing that the attacker chooses. */

/** How many were hit and are still there. */
function banished(g: Game, b: Battle): number {
  const key = targetKey({ type: 'piece', seat: b.defender, kind: 'warrior', name: 'warrior', count: 1 });
  return Math.min(b.sides.defender.taken[key] ?? 0, followersAt(g, b.at, b.defender));
}

/** Along the paths of whoever moves, and whoever rules doesn't matter. Nobody leaves a snare (13.7.2). */
const destinations = (g: Game, b: Battle): ClearingId[] =>
  whatForbidsLeaving(g, b.defender, b.at) ? [] : adjacentTo(g, b.at, b.defender);

/** Returns false if nobody has to go. */
export function askWhereTo(c: Ctx, b: Battle): boolean {
  const count = banished(c, b);
  const places = destinations(c, b);
  if (count === 0 || places.length === 0) return false;
  const them = count === 1 ? 'the warrior' : `the ${count} warriors`;
  c.ask({
    seat: b.attacker,
    kind: 'battle.banish',
    lawRef: '17.6.1.1',
    prompt: `Choose where ${them} you hit must go`,
    options: places.map(
      (to): Option => ({
        id: `to:${to}`,
        action: 'sendAway',
        label: 'Send them there',
        subject: { type: 'warrior', seat: b.defender },
        from: inClearing(b.at),
        to: inClearing(to),
      }),
    ),
    unavailable: [],
  });
  return true;
}

/** Carry out the answer. The warriors' owner pays for whatever their move sets off (Law 1.5.5). */
export function banish(c: Ctx, b: Battle, o: Option) {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
  movePieces(c, {
    actor: b.attacker,
    from: inClearing(b.at),
    to: o.to,
    pieces: [{ seat: b.defender, kind: 'warrior', count: banished(c, b) }],
  });
}
