import type { EffectModule } from '../core/module.ts';
import { isScoring, ruledBy, score } from '../kit.ts';
import { discardOption, discardSelf } from './shared.ts';

export const royalClaim: EffectModule = {
  id: 'royal-claim',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options(g, self) {
        const points = ruledBy(g, self.seat).length;
        // Law 3.3.1: with a dominance card in play there are no points to score.
        if (points === 0 || !isScoring(g, self.seat)) return [];
        return [discardOption(self, points === 1 ? 'Score 1 point' : `Score ${points} points`)];
      },
      use(c, self) {
        discardSelf(c, self);
        score(c, [{ seat: self.seat, points: ruledBy(c, self.seat).length, reason: 'Royal Claim' }]);
      },
    },
  },
};
