import type { EffectModule } from '../core/module.ts';
import type { ClearingSuit } from '../core/types.ts';
import { addHits, discard, getCard, handOf, suitsOf } from '../kit.ts';

/** For either side of a battle in a clearing of this suit. */
export const partisans = (suit: ClearingSuit, plural: string): EffectModule => ({
  id: `${suit}-partisans`,
  hooks: {
    battleAction: {
      when: 'afterRoll',
      options: (g, _self, b) =>
        suitsOf(g, b.at).includes(suit)
          ? [
              {
                id: 'use',
                action: 'use',
                label: `Deal an extra hit, then discard all your cards except ${plural}`,
              },
            ]
          : [],
      use(c, { seat }, b) {
        addHits(b, seat, 1, `${suit.charAt(0).toUpperCase()}${suit.slice(1)} Partisans`);
        for (const card of [...handOf(c, seat)]) if (getCard(card).suit !== suit) discard(c, seat, card);
      },
    },
  },
});
