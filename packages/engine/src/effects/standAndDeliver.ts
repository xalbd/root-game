import type { EffectModule } from '../core/module.ts';
import { enemyPlayersOf, hasCardsToTake, score, takeRandomCard } from '../kit.ts';
import { seatOptions, targetOf } from './shared.ts';

export const standAndDeliver: EffectModule = {
  id: 'stand-and-deliver',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options: (g, { seat }) =>
        seatOptions(
          enemyPlayersOf(g, seat).filter((x) => hasCardsToTake(g, x)),
          'Take a random card from',
        ),
      use(c, { seat }, o) {
        const enemy = targetOf(o);
        takeRandomCard(c, enemy, { zone: 'hand', seat });
        score(c, [{ seat: enemy, points: 1, reason: 'Stand and Deliver!' }]);
      },
    },
  },
};
