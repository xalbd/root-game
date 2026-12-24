import type { EffectModule } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { drawCards } from '../../kit.ts';

/* Cards that change a rule all the time. */

export const boatBuilders: EffectModule = {
  id: 'boat-builders',
  hooks: { makesRiversPaths: (_g, { seat }, who) => who === seat },
};

export const corvidPlanners: EffectModule = {
  id: 'corvid-planners',
  hooks: { movesWithoutRule: () => true },
};

export const soupKitchens: EffectModule = { id: 'soup-kitchens', hooks: { tokensRule: 2 } };

export const tunnels: EffectModule = { id: 'tunnels', hooks: { linksCrafters: true } };

export const masterEngravers: EffectModule = {
  id: 'master-engravers',
  hooks: { itemBonus: { points: 1, reason: 'Master Engravers' } },
};

const BROKER = 'murine-broker';
export const murineBroker: EffectModule = {
  id: BROKER,
  frames: {
    [BROKER]: {
      enter(c, f) {
        const { seat } = f.data as { seat: Seat };
        c.pop();
        c.emit({ type: 'named', seat, name: 'Murine Broker' });
        drawCards(c, seat);
      },
    },
  },
  hooks: {
    onOthersItem: (_g, { seat }) => [
      {
        because: seat,
        kind: BROKER,
        step: 'draw',
        data: { seat },
        label: 'Murine Broker',
        independent: true,
      },
    ],
  },
};
