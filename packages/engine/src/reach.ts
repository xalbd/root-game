import type { FactionId } from './core/types.ts';
import { rules } from './game.ts';

/** Law 5.2.1: how much each faction adds to the conflict on the map. */
const REACH: Record<FactionId, number> = {
  marquise: 10,
  eyrie: 7,
  vagabond: 5,
  'vagabond-2': 5,
  alliance: 3,
  cult: 2,
  riverfolk: 5,
  duchy: 8,
  corvid: 3,
  hundreds: 9,
  keepers: 8,
  council: 4,
  diaspora: 7,
  knaves: 4,
};
/** For the second one of the same (Law 9.7). */
const SECOND_REACH: Record<FactionId, { of: FactionId; reach: number }> = {
  'vagabond-2': { of: 'vagabond', reach: 2 },
};
/** The least recommended total, by number of players. */
const NEEDED: Record<number, number> = { 2: 17, 3: 18, 4: 21, 5: 25, 6: 28 };

/** Among these factions. The Laws don't say how far a Clockwork bot reaches, so it counts like the faction it stands for. */
export function reachOf(faction: FactionId, factions: FactionId[] = []): number {
  const second = SECOND_REACH[faction];
  return second && factions.includes(second.of)
    ? second.reach
    : (REACH[rules.factions[faction]?.automaton?.standsFor ?? faction] ?? 0);
}

export function reachCheck(factions: FactionId[]): { total: number; needed: number; enough: boolean } {
  const total = factions.reduce((n, f) => n + reachOf(f, factions), 0);
  const needed = NEEDED[factions.length] ?? 0;
  return { total, needed, enough: total >= needed };
}
