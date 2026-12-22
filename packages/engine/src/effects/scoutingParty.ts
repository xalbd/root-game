import type { EffectModule } from '../core/module.ts';

export const scoutingParty: EffectModule = {
  id: 'scouting-party',
  hooks: { ignoresAmbush: (_g, { seat }, b) => b.attacker === seat },
};
