import type { EffectModule } from '../../core/module.ts';
import { drawCards, score } from '../../kit.ts';
import { canDraw, seatOptions, targetOf } from '../shared.ts';

export const charmOffensive: EffectModule = {
  id: 'charm-offensive',
  hooks: {
    phaseAction: {
      phase: 'evening',
      at: 'start',
      options: (g, { seat }) =>
        canDraw(g)
          ? seatOptions(
              // "Another player", so a coalition partner too.
              [...g.s.seats.keys()].filter((x) => x !== seat),
              'Draw a card, and 1 point for',
            )
          : [],
      use(c, { seat }, o) {
        drawCards(c, seat);
        score(c, [{ seat: targetOf(o), points: 1, reason: 'Charm Offensive' }]);
      },
    },
  },
};
