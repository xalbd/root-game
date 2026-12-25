import type { BotChoice, Level } from '../../core/automaton.ts';
import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';

export const LEVELS: Level[] = ['easy', 'default', 'challenging', 'nightmare'];

export const choiceOf = (g: Game, seat: Seat): BotChoice =>
  g.s.setup.clockwork?.[seatOf(g, seat).faction] ?? { level: 'default', traits: [] };
export const levelOf = (g: Game, seat: Seat): Level => choiceOf(g, seat).level;
export const hasTrait = (g: Game, seat: Seat, trait: string): boolean =>
  choiceOf(g, seat).traits.includes(trait);
/** Challenging, and nightmare too, which only adds a point each turn. */
export const isHard = (g: Game, seat: Seat): boolean =>
  ['challenging', 'nightmare'].includes(levelOf(g, seat));
