import type { FactionId } from '@root/engine';
import { hirelingUis } from '../hirelings/index.ts';
import { alliance } from './alliance/index.ts';
import { clockwork } from './clockwork/index.ts';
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
import { practice } from './practice.ts';
import { riverfolk } from './riverfolk/index.ts';
import { SHAPES } from './shapes.ts';
import type { FactionUi } from './types.ts';
import { undrafted } from './undrafted/index.ts';
import { secondVagabond, vagabond } from './vagabond/index.ts';

export type { FactionUi, Figure, PanelProps, PieceLook } from './types.ts';

/** A new faction needs a folder like these and a place in this list. */
const factions: FactionUi[] = [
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
  ...practice,
];

const byId = new Map(factions.map((f) => [f.id, f]));

const unknown = (id: FactionId): FactionUi => ({
  id,
  name: id,
  color: 'grey',
  figure: SHAPES.circle,
  pieces: {},
  deciding: {},
  actions: {},
  piles: {},
  sentence: () => null,
});

/** Also of a hireling, by the side of its card (`hirelings/index.ts`). */
export const factionUi = (id: FactionId): FactionUi => byId.get(id) ?? hirelingUis.get(id) ?? unknown(id);
/** What an action on somebody else's board is called, and is good for. */
export const onTheirBoard = (action: string) =>
  factions.map((f) => f.forOthers?.[action]).find((x) => x !== undefined);
/** By the kind of a decision, whoever has to make it. Kinds are unique, because they start with the faction's id. */
export const decidingWords = (kind: string): string | undefined =>
  factions.map((f) => f.deciding[kind]).find((words) => words !== undefined);
