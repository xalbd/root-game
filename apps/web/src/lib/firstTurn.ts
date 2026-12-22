import type { Decision, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** How to begin, for a player's first turn of the game. */
export function firstTurnHint(d: Decision, view: PlayerView): string | null {
  const { seat, number, phase } = view.turn;
  const own = view.seats.find((s) => s.seat === view.you);
  if (!own || seat !== own.seat || number > view.seats.length) return null;
  return factionUi(own.faction).firstTurn?.[d.kind === 'turn.action' ? phase : d.kind] ?? null;
}
