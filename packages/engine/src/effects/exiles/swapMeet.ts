import type { EffectModule } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { askForCard, giveCard, hasCardsToTake, subjectCard, takeRandomCard } from '../../kit.ts';
import { seatOptions, targetOf } from '../shared.ts';

const FRAME = 'swap-meet';
type Swap = { seat: Seat; with: Seat };

export const swapMeet: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat, with: other } = f.data as Swap;
        const asked = askForCard(c, {
          seat,
          kind: FRAME,
          lawRef: '4.1.3',
          prompt: 'Swap Meet: which card do you give back?',
          action: 'give',
          verb: 'Give',
          to: { zone: 'hand', seat: other },
          fits: () => true,
        });
        if (!asked) c.pop();
      },
      answer(c, f, _d, o) {
        const { seat, with: other } = f.data as Swap;
        c.pop();
        giveCard(c, seat, subjectCard(o), { zone: 'hand', seat: other });
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options: (g, { seat }) =>
        seatOptions(
          [...g.s.seats.keys()].filter((x) => x !== seat && hasCardsToTake(g, x)),
          'Swap a random card with',
        ),
      use(c, { seat }, o) {
        const other = targetOf(o);
        c.push(FRAME, 'give', { seat, with: other } satisfies Swap);
        takeRandomCard(c, other, { zone: 'hand', seat });
      },
    },
  },
};
