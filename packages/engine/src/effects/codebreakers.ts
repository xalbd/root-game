import type { EffectModule } from '../core/module.ts';
import { handOf, showHand } from '../kit.ts';
import { seatOptions, targetOf } from './shared.ts';

export const codebreakers: EffectModule = {
  id: 'codebreakers',
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      options: (g, { seat }) =>
        seatOptions(
          // "Another player", so a coalition partner too.
          [...g.s.seats.keys()].filter((x) => x !== seat && handOf(g, x).length > 0),
          'Look at the hand of',
        ),
      use: (c, { seat }, o) => showHand(c, targetOf(o), seat),
    },
  },
};
