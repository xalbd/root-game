import type { HirelingModule } from '../core/module.ts';
import { advocates, messengers } from './advocates.ts';
import { band, streetBand } from './band.ts';
import { bandits, gangs } from './bandits.ts';
import { bearers, smugglers } from './bearers.ts';
import { dynasty, nobles } from './dynasty.ts';
import { brigand, exile } from './exile.ts';
import { artisans, expedition } from './expedition.ts';
import { farmers, struggling } from './farmers.ts';
import { divers, flotilla } from './flotilla.ts';
import { shared } from './frames.ts';
import { patrol, physicians } from './patrol.ts';
import { envoys, prophets } from './prophets.ts';
import { protector, stoic } from './protector.ts';
import { roamers, tinkers } from './roamers.ts';
import { sentries, spies } from './spies.ts';
import { scouts, uprising } from './uprising.ts';
import { bodyguards, vaults } from './vaults.ts';

const all: HirelingModule[] = [
  patrol,
  physicians,
  dynasty,
  nobles,
  flotilla,
  divers,
  prophets,
  envoys,
  spies,
  sentries,
  bearers,
  smugglers,
  vaults,
  bodyguards,
  band,
  streetBand,
  protector,
  stoic,
  uprising,
  scouts,
  farmers,
  struggling,
  advocates,
  messengers,
  roamers,
  tinkers,
  expedition,
  artisans,
  bandits,
  gangs,
  exile,
  brigand,
];
/** Hirelings (Law 22), by the sides of their cards. A card can be dealt once both of its sides are here. */
export const hirelings: HirelingModule[] = all.map((m) => ({ ...m, frames: { ...shared, ...m.frames } }));
