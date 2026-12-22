import type { FactionId } from '@root/engine';
import { alliance } from './alliance/index.ts';
import { eyrie } from './eyrie/index.ts';
import { marquise } from './marquise/index.ts';
import { practice } from './practice.ts';
import { SHAPES } from './shapes.ts';
import type { FactionUi } from './types.ts';
import { vagabond } from './vagabond/index.ts';

export type { FactionUi, PanelProps, PieceLook, Shape } from './types.ts';

/** A new faction needs a folder like these and a place in this list. */
const factions: FactionUi[] = [marquise, eyrie, alliance, vagabond, ...practice];

const byId = new Map(factions.map((f) => [f.id, f]));

const unknown = (id: FactionId): FactionUi => ({
  id,
  name: id,
  color: 'grey',
  shape: SHAPES.circle,
  emblem: '',
  pieces: {},
  deciding: {},
  actions: {},
  piles: {},
  sentence: () => null,
});

export const factionUi = (id: FactionId): FactionUi => byId.get(id) ?? unknown(id);
/** By the kind of a decision, whoever has to make it. Kinds are unique, because they start with the faction's id. */
export const decidingWords = (kind: string): string | undefined =>
  factions.map((f) => f.deciding[kind]).find((words) => words !== undefined);
