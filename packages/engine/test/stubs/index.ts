import { createRules } from '../../src/core/registry.ts';
import { effects } from '../../src/effects/index.ts';
import { factions as realFactions } from '../../src/factions/index.ts';
import { hirelings } from '../../src/hirelings/index.ts';
import { type FactionId, type GameState, STANDARD, type Table } from '../../src/index.ts';
import { landmarks } from '../../src/landmarks/index.ts';
import { sharedFrames } from '../../src/rules/index.ts';
import { newGame } from '../../src/rules/setup.ts';
import { birds } from './birds.ts';
import { cats } from './cats.ts';
import './content.ts';
import { stubEffects } from './effects.ts';
import { mice } from './mice.ts';
import { rogue } from './rogue.ts';

/** Made-up factions and cards that need every part of the engine. They only exist in tests, next to the real ones. */
const factions = [cats, birds, mice, rogue, ...realFactions];
export type StubFaction = 'cats' | 'birds' | 'mice' | 'rogue';
export const stubRules = createRules(sharedFrames, factions, stubEffects);
/** The made-up factions with the cards of the app. */
export const realCardRules = createRules(sharedFrames, factions, effects, landmarks, hirelings);

const version = { schema: 0, rulesVersion: 'test' };
export const stubGame = (chosen: FactionId[], seed = 1): GameState =>
  newGame(
    stubRules,
    { map: 'stub', deck: 'stub', factions: chosen, targetScore: 30 },
    [seed, 2, 3, 4],
    version,
  );
/** Play it by `realCardRules`. */
export const autumnGame = (chosen: FactionId[], seed = 1, table: Table = STANDARD): GameState =>
  newGame(realCardRules, { ...table, factions: chosen, targetScore: 30 }, [seed, 2, 3, 4], version);
