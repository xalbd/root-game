import type { Suit } from '../../core/types.ts';
import { MINISTERS, type Minister } from '../duchy/board.ts';

/**
 * From top to bottom on the board of the Drillbit Duchy (10.3.5, 10.7). The Law shows the suits of the first six. Our
 * ruling: the last three go on in the same order.
 */
export const SUIT_OF = {
  captain: 'fox',
  marshal: 'rabbit',
  foremole: 'mouse',
  brigadier: 'fox',
  banker: 'rabbit',
  mayor: 'mouse',
  earl: 'fox',
  baron: 'rabbit',
  duchess: 'mouse',
} as const satisfies Record<Minister, Suit>;
export const COURT = Object.keys(SUIT_OF) as Minister[];
export const nameOf = (minister: Minister): string => MINISTERS[minister].name;

/** What each does on this board. */
export const DUTY: Record<Minister, string> = {
  captain: 'As attacker, an extra hit where there is a tunnel.',
  marshal: 'Places a warrior beside the least guarded building.',
  foremole: 'One more warrior when recruiting.',
  brigadier: 'Digs with three or more warriors in the Burrow.',
  banker: 'Builds.',
  mayor: 'Trades a warrior for a point.',
  earl: 'Scores 1 for each citadel.',
  baron: 'Scores 1 for each market.',
  duchess: 'Scores 2 if all tunnels are on the map.',
};
