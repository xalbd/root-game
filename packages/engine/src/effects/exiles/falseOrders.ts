import type { Option } from '../../core/decisions.ts';
import type { MovedGroup } from '../../core/events.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import {
  championsAt,
  clearingsFor,
  enemyPlayersOf,
  followersAt,
  inClearing,
  isScorched,
  movePieces,
  stepsFrom,
  warriorsAt,
  whatForbidsLeaving,
} from '../../kit.ts';
import { factionOf } from '../../rules/hooks.ts';
import { discardSelf, targetOf } from '../shared.ts';

/** Half of the warriors there, rounded up. Those with names go last, and a warlord never does (Law 14.2.2). */
function ordered(g: Game, target: Seat, from: ClearingId): MovedGroup[] {
  const half = Math.ceil(warriorsAt(g, from, target) / 2);
  const plain = Math.min(half, followersAt(g, from, target));
  const named = factionOf(g, target).champions?.staysPut ? [] : championsAt(g, from, target);
  return [
    { seat: target, kind: 'warrior' as const, count: plain },
    ...named
      .slice(0, half - plain)
      .map((name) => ({ seat: target, kind: 'warrior' as const, count: 1, name })),
  ].filter((p) => p.count > 0);
}
const countOf = (pieces: MovedGroup[]) => pieces.reduce((n, p) => n + p.count, 0);

export const falseOrders: EffectModule = {
  id: 'false-orders',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options: (g, { seat, card }) =>
        enemyPlayersOf(g, seat).flatMap((target) =>
          clearingsFor(g, target)
            .filter((from) => countOf(ordered(g, target, from)) > 0 && !whatForbidsLeaving(g, target, from))
            .flatMap((from) =>
              stepsFrom(g, from, target)
                .filter((to) => !isScorched(g, to))
                .map(
                  (to): Option => ({
                    id: `${from}:${to}:${target}`,
                    action: 'use',
                    label: `Move ${countOf(ordered(g, target, from))} of the warriors of`,
                    subject: { type: 'warrior', seat: target },
                    from: inClearing(from),
                    to: inClearing(to),
                    target,
                    ...(card && { card }),
                  }),
                ),
            ),
        ),
      use(c, self, o) {
        if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
        discardSelf(c, self);
        movePieces(c, {
          actor: self.seat,
          from: o.from,
          to: o.to,
          pieces: ordered(c, targetOf(o), o.from.clearing),
        });
      },
    },
  },
};
