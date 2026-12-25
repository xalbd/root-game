import type { Forbidder, Game, Self } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { isEnemy } from '../../rules/queries.ts';
import { PLOT } from './board.ts';
import { ownOf } from './state.ts';

const isSnare = (g: Game, seat: Seat, who: Seat, at: ClearingId): boolean => {
  const x = ownOf(g, seat).plots[at];
  return x?.isUp === true && x.plot === 'snare' && isEnemy(g, seat, who);
};
/** Law 13.7.2. Bots take no notice of it (Rootbotics 11.8.2). */
export const snare = (g: Game, { seat }: Self, who: Seat, at: ClearingId): Forbidder | null =>
  isSnare(g, seat, who, at) && !isAutomaton(g, who) ? { name: 'A snare', lawRef: '13.7.2' } : null;
/** They remove it instead. */
export const snared = (g: Game, { seat }: Self, who: Seat, at: ClearingId): string | null =>
  isSnare(g, seat, who, at) ? PLOT : null;
