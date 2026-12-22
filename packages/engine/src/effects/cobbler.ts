import type { EffectModule } from '../core/module.ts';
import { moveOptions, takeMove } from '../kit.ts';

export const cobbler: EffectModule = {
  id: 'cobbler',
  hooks: {
    phaseAction: {
      phase: 'evening',
      at: 'start',
      options: (g, { seat }) => moveOptions(g, seat),
      use: (c, { seat }, o, param) => takeMove(c, seat, o, param),
    },
  },
};
