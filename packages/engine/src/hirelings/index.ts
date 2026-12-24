import type { HirelingModule } from '../core/module.ts';
import { band, streetBand } from './band.ts';
import { bearers, smugglers } from './bearers.ts';
import { dynasty, nobles } from './dynasty.ts';
import { divers, flotilla } from './flotilla.ts';
import { shared } from './frames.ts';
import { patrol, physicians } from './patrol.ts';
import { envoys, prophets } from './prophets.ts';
import { protector, stoic } from './protector.ts';
import { sentries, spies } from './spies.ts';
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
];
/** Hirelings (Law 22), by the sides of their cards. A card can be dealt once both of its sides are here. */
export const hirelings: HirelingModule[] = all.map((m) => ({ ...m, frames: { ...shared, ...m.frames } }));
