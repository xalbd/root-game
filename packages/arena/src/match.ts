import type { FactionId, RngState } from '@root/engine';

/** One seat for the bots that are tested, against bots of the other version in all other seats. */
export interface Match {
  factions: FactionId[];
  /** Whose place in `factions` the tested bot has. */
  tested: number;
  seed: RngState;
}

/**
 * Every faction is tested equally often, in every place of the turn order, and in the same games as the others. So a bot
 * that is no better wins one game in as many as there are factions, however unequal the factions are. That doesn't hold
 * for a single faction, chosen with `as`.
 */
export function matchOf(n: number, factions: FactionId[], as?: FactionId): Match {
  const count = factions.length;
  const deal = as ? n : Math.floor(n / count);
  const inOrder = factions.map((_, i) => factions[(i + deal) % count] as FactionId);
  return { factions: inOrder, tested: as ? inOrder.indexOf(as) : n % count, seed: [deal + 1, 77, 3, 4] };
}

export interface Result {
  faction: FactionId;
  /** Half of a win for each of two in a coalition. */
  won: number;
  score: number;
  turns: number;
  /** Milliseconds for each decision of the tested bot. */
  pace: number;
}

/** The share that was won, and how far off it can be by chance (with 95% confidence). */
export function share(results: Result[]) {
  const n = results.length;
  const won = results.reduce((sum, r) => sum + r.won, 0) / n;
  return { won, margin: 1.96 * Math.sqrt((won * (1 - won)) / n) };
}
