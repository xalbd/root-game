import type { EffectModule } from '../core/module.ts';
import { addHits } from '../kit.ts';
import { discardOption, discardSelf } from './shared.ts';

export const sappers: EffectModule = {
  id: 'sappers',
  hooks: {
    battleAction: {
      when: 'afterRoll',
      side: 'defender',
      options: (_g, self) => [discardOption(self, 'Deal an extra hit')],
      use(c, self, b) {
        discardSelf(c, self);
        addHits(b, self.seat, 1, 'Sappers');
      },
    },
  },
};
