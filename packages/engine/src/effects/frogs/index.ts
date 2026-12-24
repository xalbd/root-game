import type { EffectModule } from '../../core/module.ts';
import { agitators, assimilationists, militias, settlers } from './forced.ts';
import { advocates, allLaborers, companions, frogPartisans } from './lasting.ts';
import { stewards } from './stewards.ts';

/** The cards that the Lilypad Diaspora brings (Law 16.2.2). */
export const frogEffects: EffectModule[] = [
  ...allLaborers,
  advocates,
  agitators,
  assimilationists,
  companions,
  frogPartisans,
  militias,
  settlers,
  stewards,
];
