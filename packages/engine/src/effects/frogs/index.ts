import type { EffectModule } from '../../core/module.ts';
import { partisans } from '../partisans.ts';
import { agitators, assimilationists, militias, settlers } from './forced.ts';
import { advocates, allLaborers, companions } from './lasting.ts';
import { stewards } from './stewards.ts';

/** The cards that the Lilypad Diaspora brings (Law 16.2.2). */
export const frogEffects: EffectModule[] = [
  ...allLaborers,
  advocates,
  agitators,
  assimilationists,
  companions,
  partisans('frog', 'frogs'),
  militias,
  settlers,
  stewards,
];
