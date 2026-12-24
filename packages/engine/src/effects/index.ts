import type { EffectModule } from '../core/module.ts';
import { armorers } from './armorers.ts';
import { betterBurrowBank } from './betterBurrowBank.ts';
import { brutalTactics } from './brutalTactics.ts';
import { cobbler } from './cobbler.ts';
import { codebreakers } from './codebreakers.ts';
import { commandWarren } from './commandWarren.ts';
import { exilesEffects } from './exiles/index.ts';
import { favors } from './favor.ts';
import { frogEffects } from './frogs/index.ts';
import { royalClaim } from './royalClaim.ts';
import { sappers } from './sappers.ts';
import { scoutingParty } from './scoutingParty.ts';
import { squiresEffects } from './squires/index.ts';
import { standAndDeliver } from './standAndDeliver.ts';
import { taxCollector } from './taxCollector.ts';

/** Every crafted card with an effect, by the `effect` in its card data. */
export const effects: EffectModule[] = [
  armorers,
  betterBurrowBank,
  brutalTactics,
  cobbler,
  codebreakers,
  commandWarren,
  ...favors,
  royalClaim,
  sappers,
  scoutingParty,
  standAndDeliver,
  taxCollector,
  ...exilesEffects,
  ...squiresEffects,
  ...frogEffects,
];
