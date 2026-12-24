import type { LandmarkModule } from '../core/module.ts';

export const treetop: LandmarkModule = {
  id: 'treetop',
  hooks: {
    removalPoints: (_, { seat }, { fromTreetop }) =>
      fromTreetop === seat ? { points: 1, reason: 'the Elder Treetop' } : null,
  },
};
