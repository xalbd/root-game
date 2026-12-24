import type { Option } from '../core/decisions.ts';
import type { MovedGroup } from '../core/events.ts';
import type { Battle, Ctx, Game } from '../core/module.ts';
import type { Location } from '../core/types.ts';
import { banishable, targetKey } from './hits.ts';
import { inClearing, movePieces } from './pieces.ts';
import { waysOut, whatForbidsLeaving } from './queries.ts';

/* Law 17.6.1.1: warriors that were hit move away together, to one place that the attacker chooses. */

/** Those that were hit and are still there. */
const banished = (g: Game, b: Battle): MovedGroup[] =>
  banishable(g, b)
    .flat()
    .flatMap((t) => {
      const count = b.sides.defender.taken[targetKey(t)] ?? 0;
      if (t.type !== 'piece' || count === 0) return [];
      const name = t.name === 'warrior' ? {} : { name: t.name };
      return [{ seat: t.seat, kind: 'warrior' as const, ...name, count: Math.min(count, t.count) }];
    });

/** Along the paths of whoever moves, and whoever rules doesn't matter. Nobody leaves a snare (13.7.2). */
const destinations = (g: Game, b: Battle): Location[] =>
  whatForbidsLeaving(g, b.defender, b.at) ? [] : waysOut(g, inClearing(b.at), b.defender);

/** Returns false if nobody has to go. */
export function askWhereTo(c: Ctx, b: Battle): boolean {
  const count = banished(c, b).reduce((n, p) => n + p.count, 0);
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
        id: `to:${to.at === 'clearing' ? to.clearing : to.forest}`,
        action: 'sendAway',
        label: 'Send them there',
        subject: { type: 'warrior', seat: b.defender },
        from: inClearing(b.at),
        to,
      }),
    ),
    unavailable: [],
  });
  return true;
}

/** Carry out the answer. The warriors' owner pays for whatever their move sets off (Law 1.5.5). */
export function banish(c: Ctx, b: Battle, o: Option) {
  if (o.to?.at !== 'clearing' && o.to?.at !== 'forest') throw new Error(`${o.id} is nowhere`);
  movePieces(c, { actor: b.attacker, from: inClearing(b.at), to: o.to, pieces: banished(c, b) });
}
