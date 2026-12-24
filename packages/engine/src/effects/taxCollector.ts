import type { Option } from '../core/decisions.ts';
import type { EffectModule } from '../core/module.ts';
import { clearingsOf, drawCards, followersAt, inClearing, mayChange, payPieces } from '../kit.ts';

export const taxCollector: EffectModule = {
  id: 'tax-collector',
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      options: (g, { seat }) =>
        clearingsOf(g)
          .filter((at) => followersAt(g, at, seat) > 0 && mayChange(g, seat, at))
          .map(
            (at): Option => ({
              id: at,
              action: 'use',
              label: 'Draw a card for a warrior',
              subject: { type: 'warrior', seat },
              from: inClearing(at),
              to: { at: 'supply', seat },
            }),
          ),
      use(c, { seat }, o) {
        const at = o.from?.at === 'clearing' ? o.from.clearing : null;
        if (at === null) throw new Error(`${o.id} is not a clearing`);
        payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
        // Law 1.4.2: whatever the removal set off waits until this effect is finished.
        drawCards(c, seat);
      },
    },
  },
};
