import type { EffectModule } from '../../core/module.ts';
import type { CardId, Seat } from '../../core/types.ts';
import { askForCard, craftFor, getCard, handOf, obstacle, seatOf, showHand, subjectCard } from '../../kit.ts';
import { cardOf, discardSelf } from '../shared.ts';

const FRAME = 'apprentice';

export const apprentice: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const self = f.data as { seat: Seat; card: CardId };
        const { seat } = self;
        if (f.step === 'discard') {
          c.pop();
          if (seatOf(c, seat).play.includes(self.card)) discardSelf(c, self);
          return;
        }
        const fits = (card: CardId) => 'cost' in getCard(card) && obstacle(c, seat, card) === null;
        if (handOf(c, seat).some(fits)) {
          askForCard(c, {
            seat,
            kind: FRAME,
            lawRef: '4.1',
            prompt: 'Apprentice: craft a card without paying for it.',
            action: 'craft',
            verb: 'Craft',
            to: { zone: 'play', seat },
            fits,
          });
          return;
        }
        c.pop();
        for (const to of c.s.seats.keys()) if (to !== seat) showHand(c, seat, to);
      },
      answer(c, f, { seat }, o) {
        c.goto('discard', f.data);
        craftFor(c, seat, subjectCard(o));
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      must: true,
      options: (g, { seat }) =>
        handOf(g, seat).length > 0
          ? [{ id: 'use', action: 'use', label: 'Craft a card for free, or show your hand' }]
          : [],
      use: (c, self) => c.push(FRAME, 'ask', { seat: self.seat, card: cardOf(self) }),
    },
  },
};
