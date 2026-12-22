import type { FactionModule } from '../core/module.ts';
import type { FactionId } from '../core/types.ts';
import { alliance } from './alliance/index.ts';
import { eyrie } from './eyrie/index.ts';
import { marquise } from './marquise/index.ts';
import { practiceFaction } from './practice/index.ts';
import { vagabond } from './vagabond/index.ts';

/** Placeholder colours until the real factions arrive. */
export const TOY_FACTIONS: FactionId[] = ['orange', 'blue', 'green', 'grey'];

/** Every faction that can be played. */
export const factions: FactionModule[] = [
  ...TOY_FACTIONS.map(practiceFaction),
  marquise,
  eyrie,
  alliance,
  vagabond,
];
