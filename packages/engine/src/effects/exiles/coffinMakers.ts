import type { Ctx, EffectModule, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { clearingsOf, getCard, inSupply, score, seatOf } from '../../kit.ts';

const FRAME = 'coffin-makers';
const COFFINS = 'coffins';
const PER_POINT = 5;

/** `left` is the supply of their owner right after they were removed. */
type Fallen = { seat: Seat; groups: { owner: Seat; count: number; left: number }[] };

const inCoffins = (g: Game, seat: Seat): [Seat, number][] =>
  Object.entries(seatOf(g, seat).boxes?.[COFFINS] ?? {}).map(([owner, count]) => [Number(owner), count]);
function empty(c: Ctx, seat: Seat) {
  for (const [owner, count] of inCoffins(c, seat))
    c.emit({ type: 'warriorsKept', seat, owner, count, from: COFFINS, to: null });
}
const isInPlay = (g: Game, seat: Seat) =>
  seatOf(g, seat).play.some((id) => {
    const card = getCard(id);
    return card.kind === 'effect' && card.effect === FRAME;
  });

export const coffinMakers: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        c.pop();
        if (f.step === 'score') {
          const { seat } = f.data as { seat: Seat };
          const all = inCoffins(c, seat).reduce((n, [, count]) => n + count, 0);
          score(c, [{ seat, points: Math.floor(all / PER_POINT), reason: 'Coffin Makers' }]);
          return empty(c, seat);
        }
        const { seat, groups } = f.data as Fallen;
        if (!isInPlay(c, seat)) return;
        for (const { owner, count, left } of groups) {
          // Whatever was done with them first, such as Field Hospitals, keeps them (Law 6.2.3).
          const now = inSupply(c, owner, 'warrior');
          const n = Math.min(count - Math.max(0, left - now), now);
          if (n > 0) c.emit({ type: 'warriorsKept', seat, owner, count: n, from: null, to: COFFINS });
        }
      },
    },
  },
  box: COFFINS,
  leave: empty,
  hooks: {
    afterRemoved(g, { seat }, { pieces }) {
      const map = clearingsOf(g);
      // Warriors with names of their own stay with their owner, or they couldn't come back.
      const fallen = pieces.filter((p) => p.name === 'warrior' && !p.replaced && map.includes(p.at));
      if (fallen.length === 0) return null;
      const groups = [...Map.groupBy(fallen, (p) => p.seat)].map(([owner, all]) => ({
        owner,
        count: all.reduce((n, p) => n + p.count, 0),
        left: inSupply(g, owner, 'warrior'),
      }));
      return { kind: FRAME, step: 'fill', data: { seat, groups } satisfies Fallen };
    },
    onTurnStart: (g, { seat }, who) =>
      who === seat && inCoffins(g, seat).length > 0
        ? [
            {
              because: seat,
              kind: FRAME,
              step: 'score',
              data: { seat },
              label: 'Coffin Makers',
              independent: true,
            },
          ]
        : [],
  },
};
