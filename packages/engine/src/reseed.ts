import type { Rules } from './core/module.ts';
import { seedRng, shuffled } from './core/rng.ts';
import type { GameState, RngState } from './core/types.ts';

/** Shuffle again whatever nobody may know, in place: the deck, face-down piles and the items under ruins. */
export function reseed(s: GameState, rules: Rules, entropy: RngState) {
  let rng = seedRng(entropy);
  const again = <T>(items: T[]): T[] => {
    const [order, next] = shuffled(rng, items);
    rng = next;
    return order;
  };
  s.deck = again(s.deck);
  for (const st of s.seats) {
    const visibility = rules.factions[st.faction]?.piles ?? {};
    for (const [name, cards] of Object.entries(st.piles)) {
      if (visibility[name] === 'none') st.piles[name] = again(cards);
    }
  }
  const ruins = Object.values(s.board).flatMap(({ ruin }) => (ruin && !ruin.seenBy ? [ruin] : []));
  const items = again(ruins.flatMap((r) => r.items));
  for (const ruin of ruins) ruin.items = items.splice(0, ruin.items.length);
  s.rng = rng;
}
