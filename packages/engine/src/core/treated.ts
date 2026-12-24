import type { Frame, GameState } from './types.ts';

/**
 * Call it before a frame goes on. What a player has treated a clearing as (`TurnState.treated`) ends with the action
 * they choose next: when the same question comes back a second time, or whatever asked it is over.
 */
export function endTreated(s: GameState, next: Frame) {
  const { treated } = s.turn;
  if (!treated) return;
  const place = (id: number) => s.stack.findIndex((f) => f.id === id);
  const menu = place(treated.menu);
  const isBack = next.id === treated.menu && next.step === treated.step;
  if (menu < 0 || place(next.id) < menu || (isBack && treated.isAsked)) delete s.turn.treated;
  else if (isBack) treated.isAsked = true;
}
