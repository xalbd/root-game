import type { Decision, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** What a choice before the first turn, or one that comes up rarely, is about. */
export function setupHint(d: Decision, view: PlayerView): string | null {
  const own = view.seats.find((s) => s.seat === view.you);
  return (own && factionUi(own.faction).setup?.[d.kind]) ?? null;
}

/** How to begin, for a player's first turn of the game. */
export function firstTurnHint(d: Decision, view: PlayerView): string | null {
  const { seat, number, phase } = view.turn;
  const own = view.seats.find((s) => s.seat === view.you);
  if (!own || seat !== own.seat || number > view.seats.length) return null;
  return factionUi(own.faction).firstTurn?.[d.kind === 'turn.action' ? phase : d.kind] ?? null;
}
