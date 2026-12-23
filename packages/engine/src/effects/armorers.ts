import type { EffectModule } from '../core/module.ts';
import { ignoreHits, rolledAgainst } from '../kit.ts';
import { discardOption, discardSelf } from './shared.ts';

/** Leaves extra hits, and the hits of an ambush, which nobody rolled. */
export const armorers: EffectModule = {
  id: 'armorers',
  hooks: {
    battleAction: {
      when: 'afterRoll',
      options(_g, self, b) {
        const hits = rolledAgainst(b, self.seat);
        if (hits === 0) return [];
        return [discardOption(self, hits === 1 ? 'Ignore the rolled hit' : `Ignore all ${hits} rolled hits`)];
      },
      use(c, self, b) {
        discardSelf(c, self);
        ignoreHits(b, self.seat, rolledAgainst(b, self.seat), 'Armorers');
      },
    },
  },
};
