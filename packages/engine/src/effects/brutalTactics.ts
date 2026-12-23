import type { EffectModule } from '../core/module.ts';
import { addHits, score } from '../kit.ts';

export const brutalTactics: EffectModule = {
  id: 'brutal-tactics',
  hooks: {
    battleAction: {
      when: 'afterRoll',
      options: (_g, { seat }, b) =>
        b.attacker === seat
          ? [{ id: 'use', action: 'use', label: 'Deal an extra hit, and the defender scores one point' }]
          : [],
      use(c, { seat }, b) {
        addHits(b, seat, 1, 'Brutal Tactics');
        // Before the hits land, so a defender one point short wins first (Law 3.1).
        score(c, [{ seat: b.defender, points: 1, reason: 'Brutal Tactics' }]);
      },
    },
  },
};
