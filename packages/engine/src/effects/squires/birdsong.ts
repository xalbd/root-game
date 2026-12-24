import type { EffectModule } from '../../core/module.ts';
import type { CardId } from '../../core/types.ts';
import { discard, drawCards, handOf, isPresent, mayLeap, pushLeap, riverside } from '../../kit.ts';
import { discardOption, discardSelf, returnSelf } from '../shared.ts';

/* Cards for the start of Birdsong that ask for nothing more, or only once. */

export const skyCouriers: EffectModule = {
  id: 'sky-couriers',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      options(g, { seat }) {
        const hand = handOf(g, seat);
        return hand.length === 0
          ? []
          : [
              {
                id: 'use',
                action: 'use',
                label: 'Spend cards to draw as many and one more',
                from: { at: 'hand', seat },
                to: { at: 'discard' },
                param: { type: 'subset', min: 1, size: hand.length, of: [...hand] },
              },
            ];
      },
      use(c, self, _o, param) {
        const cards = param as CardId[];
        for (const card of cards) discard(c, self.seat, card);
        // Before the draw, which may ask where the cards come from.
        discardSelf(c, self);
        drawCards(c, self.seat, cards.length + 1);
      },
    },
  },
};

export const riversteads: EffectModule = {
  id: 'riversteads',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      must: true,
      options(g, self) {
        const count = riverside(g).filter((at) => isPresent(g, at, self.seat)).length;
        const cards = count === 1 ? '1 card' : `${count} cards`;
        return [discardOption(self, `Draw ${cards}, one for each river clearing with your pieces`)];
      },
      use(c, self) {
        const count = riverside(c).filter((at) => isPresent(c, at, self.seat)).length;
        discardSelf(c, self);
        drawCards(c, self.seat, count);
      },
    },
  },
};

export const hiddenWarrens: EffectModule = {
  id: 'hidden-warrens',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      options: (g, { seat }) =>
        mayLeap(g, seat)
          ? [
              {
                id: 'use',
                action: 'use',
                label: 'Return this to your hand to move to any clearing of the same suit',
              },
            ]
          : [],
      use(c, self) {
        returnSelf(c, self);
        pushLeap(c, self.seat, 'Hidden Warrens');
      },
    },
  },
};
