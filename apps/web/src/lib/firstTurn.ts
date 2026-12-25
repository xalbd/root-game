import type { Decision, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** What a choice before the first turn, or one that comes up rarely, is about. */
export function setupHint(d: Decision, view: PlayerView): string | null {
  const own = view.seats.find((s) => s.seat === view.you);
  const hint = own && factionUi(own.faction).setup?.[d.kind];
  return (typeof hint === 'function' ? hint(view) : hint) ?? null;
}

/** By then everyone has seen the most important actions. */
const LAST_ROUND = 3;

/** How to begin, for a player's first turn of the game, and what is new in the two after it. */
export function firstTurnHint(d: Decision, view: PlayerView): string | null {
  const { seat, number, phase } = view.turn;
  const own = view.seats.find((s) => s.seat === view.you);
  if (!own || seat !== own.seat) return null;
  const { firstTurn, soon = {} } = factionUi(own.faction);
  const round = Math.ceil(number / view.seats.length);
  if (round === 1) return firstTurn?.[d.kind === 'turn.action' ? phase : d.kind] ?? null;
  if (round > LAST_ROUND) return null;
  for (const [action, hint] of Object.entries(soon)) {
    const options = d.options.filter((o) => o.action === action);
    if (options.length === 0) continue;
    const text = typeof hint === 'string' ? hint : hint(own, options);
    if (text !== null) return text;
  }
  return null;
}
