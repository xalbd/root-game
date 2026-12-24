import type { EffectModule } from '../core/module.ts';
import { battleOptions, takeBattle } from '../kit.ts';

export const commandWarren: EffectModule = {
  id: 'command-warren',
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'start',
      options: (g, { seat }) => battleOptions(g, seat, undefined, null),
      use: (c, { seat }, o) => takeBattle(c, seat, o),
    },
  },
};
