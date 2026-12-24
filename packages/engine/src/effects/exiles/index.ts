import type { EffectModule } from '../../core/module.ts';
import { partisans } from '../partisans.ts';
import { charmOffensive } from './charmOffensive.ts';
import { coffinMakers } from './coffinMakers.ts';
import { eyrieEmigre } from './eyrieEmigre.ts';
import { falseOrders } from './falseOrders.ts';
import { informants } from './informants.ts';
import {
  boatBuilders,
  corvidPlanners,
  masterEngravers,
  murineBroker,
  soupKitchens,
  tunnels,
} from './lasting.ts';
import { league } from './league.ts';
import { propagandaBureau } from './propagandaBureau.ts';
import { saboteurs } from './saboteurs.ts';
import { swapMeet } from './swapMeet.ts';

/** The Exiles and Partisans deck (Law 19.2). */
export const exilesEffects: EffectModule[] = [
  boatBuilders,
  charmOffensive,
  coffinMakers,
  corvidPlanners,
  eyrieEmigre,
  falseOrders,
  informants,
  league,
  masterEngravers,
  murineBroker,
  partisans('fox', 'foxes'),
  partisans('mouse', 'mice'),
  partisans('rabbit', 'rabbits'),
  propagandaBureau,
  saboteurs,
  soupKitchens,
  swapMeet,
  tunnels,
];
