import type { FactionModule } from '../core/module.ts';
import type { FactionId } from '../core/types.ts';
import { alliance } from './alliance/index.ts';
import { clockworkAlliance } from './clockwork/alliance.ts';
import { clockworkCorvid } from './clockwork/corvid.ts';
import { clockworkCult } from './clockwork/cult.ts';
import { clockworkDuchy } from './clockwork/duchy.ts';
import { clockworkEyrie } from './clockwork/eyrie.ts';
import { clockworkMarquise } from './clockwork/marquise.ts';
import { clockworkRiverfolk } from './clockwork/riverfolk.ts';
import { vagabot } from './clockwork/vagabot.ts';
import { corvid } from './corvid/index.ts';
import { council } from './council/index.ts';
import { cult } from './cult/index.ts';
import { diaspora } from './diaspora/index.ts';
import { duchy } from './duchy/index.ts';
import { eyrie } from './eyrie/index.ts';
import { hundreds } from './hundreds/index.ts';
import { keepers } from './keepers/index.ts';
import { knaves } from './knaves/index.ts';
import { marquise } from './marquise/index.ts';
import { practiceFaction } from './practice/index.ts';
import { riverfolk } from './riverfolk/index.ts';
import { undrafted } from './undrafted.ts';
import { secondVagabond, vagabond } from './vagabond/index.ts';

/** What players can choose from. A faction that is added here appears in the lobby. */
export const OFFERED_FACTIONS: FactionId[] = [
  'marquise',
  'eyrie',
  'alliance',
  'vagabond',
  'cult',
  'riverfolk',
  'duchy',
  'corvid',
  'hundreds',
  'keepers',
  'council',
  'diaspora',
  'knaves',
];

/** For tests only. */
export const TOY_FACTIONS: FactionId[] = ['orange', 'blue', 'green', 'grey'];

const clockwork: FactionModule[] = [
  clockworkMarquise,
  clockworkEyrie,
  clockworkAlliance,
  vagabot,
  clockworkDuchy,
  clockworkCorvid,
  clockworkCult,
  clockworkRiverfolk,
];
/** Bots that only play for themselves (Law of Rootbotics). */
export const CLOCKWORK: FactionId[] = clockwork.map(({ id }) => id);

/** Every faction that can be played. */
export const factions: FactionModule[] = [
  ...TOY_FACTIONS.map(practiceFaction),
  marquise,
  eyrie,
  alliance,
  vagabond,
  secondVagabond,
  cult,
  riverfolk,
  duchy,
  corvid,
  hundreds,
  keepers,
  council,
  diaspora,
  knaves,
  ...clockwork,
  undrafted,
];

const SECOND_OF = new Map(
  factions.flatMap(({ id, secondOf }) => (secondOf ? [[id, secondOf] as const] : [])),
);
/** What can only be chosen once somebody plays the first one of it (Law 9.7). */
export const SECONDS: FactionId[] = [...SECOND_OF.keys()];
/** Whose board, rules and pictures a faction has. A Clockwork bot has its own board, and only the same pieces. */
export const playsLike = (id: FactionId): FactionId => SECOND_OF.get(id) ?? id;
