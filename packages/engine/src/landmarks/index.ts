import type { LandmarkModule } from '../core/module.ts';
import { blackMarket } from './blackMarket.ts';
import { mousehold } from './mousehold.ts';
import { rabbittown } from './rabbittown.ts';
import { treetop } from './treetop.ts';

/** Landmarks that do more than change the map (Law 24). For the others see `content/landmarks.ts`. */
export const landmarks: LandmarkModule[] = [blackMarket, mousehold, rabbittown, treetop];
