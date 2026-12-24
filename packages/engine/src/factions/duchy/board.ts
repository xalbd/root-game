import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inSupply, tokensAt } from '../../rules/queries.ts';

/** Law 12.2.2. */
export const BURROW: ClearingId = 'burrow';
export const TUNNEL = 'tunnel';
export const TUNNEL_COUNT = 3;
export const BUILDINGS = ['citadel', 'market'] as const;
export type Building = (typeof BUILDINGS)[number];
export const BUILDING_COUNT = 3;

/** Lowest first. */
export const RANKS = ['squire', 'noble', 'lord'] as const;
export type Rank = (typeof RANKS)[number];
/*
 * Printed on the faction board and the minister cards. Transcribed from haunt-roll-fail
 * (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License), root/faction-underground.scala. The cards agree with
 * those that Leder has published, the board has not yet been checked against a physical copy.
 */
export const CROWNS_PER_RANK = 3;
/** Cards to reveal, and what the space under each crown scores (Law 12.5.3). */
export const SWAY: Record<Rank, { cards: number; points: number }> = {
  squire: { cards: 2, points: 1 },
  noble: { cards: 3, points: 2 },
  lord: { cards: 4, points: 3 },
};
/** Warrior icons under each citadel, and card icons under each market, from left to right. */
export const ICONS: Record<Building, number[]> = { citadel: [1, 2, 2], market: [1, 1, 1] };

export const MINISTERS = {
  foremole: { name: 'Foremole', rank: 'squire' },
  captain: { name: 'Captain', rank: 'squire' },
  marshal: { name: 'Marshal', rank: 'squire' },
  brigadier: { name: 'Brigadier', rank: 'noble' },
  banker: { name: 'Banker', rank: 'noble' },
  mayor: { name: 'Mayor', rank: 'noble' },
  duchess: { name: 'Duchess of Mud', rank: 'lord' },
  baron: { name: 'Baron of Dirt', rank: 'lord' },
  earl: { name: 'Earl of Stone', rank: 'lord' },
} as const satisfies Record<string, { name: string; rank: Rank }>;
export type Minister = keyof typeof MINISTERS;
export const MINISTER_IDS = Object.keys(MINISTERS) as Minister[];

/** Removed buildings go back to the rightmost empty space (Law 21.24), so the empty spaces are always the first. */
export const builtOf = (g: Game, seat: Seat, name: Building): number =>
  BUILDING_COUNT - inSupply(g, seat, name);
const showing = (g: Game, seat: Seat, name: Building): number =>
  ICONS[name].slice(0, builtOf(g, seat, name)).reduce((n, icons) => n + icons, 0);
/** Law 12.4. */
export const recruitCount = (g: Game, seat: Seat): number => 1 + showing(g, seat, 'citadel');
/** Law 12.6.3. */
export const drawCount = (g: Game, seat: Seat): number => 1 + showing(g, seat, 'market');

export const hasTunnel = (g: Game, seat: Seat, at: ClearingId): boolean => tokensAt(g, at, seat, TUNNEL) > 0;
export const tunnelsOf = (g: Game, seat: Seat): ClearingId[] =>
  Object.keys(g.s.board).filter((at) => hasTunnel(g, seat, at));
