import { findCard } from '../content/index.ts';
import { copyOf } from '../core/copy.ts';
import type { Rules } from '../core/module.ts';
import { seedRng, shuffled } from '../core/rng.ts';
import type { CardId, GameState, RngState, Seat } from '../core/types.ts';

/** Quests and frog cards have a back of their own, so they are never taken for other cards. */
const backOf = (id: CardId) => {
  const suit = findCard(id)?.suit;
  return suit === undefined ? 'quest' : suit === 'frog' ? 'frog' : 'plain';
};

/**
 * A table that looks the same to `seat`, with everything it can't see dealt out again. Hidden cards are put in order
 * first, so that nothing about where they really are can be left in the result.
 */
export function imagine(real: GameState, seat: Seat, rules: Rules, entropy: RngState): GameState {
  const s = copyOf(real);
  // The questions of others can name their cards.
  s.pending = s.pending.filter((p) => p.seat === seat);
  let rng = seedRng(entropy);
  const mixed = <T>(items: T[], key: (item: T) => string): T[] => {
    const inOrder = items.toSorted((a, b) => (key(a) < key(b) ? -1 : 1));
    const [order, next] = shuffled(rng, inOrder);
    rng = next;
    return order;
  };

  const hidden: { cards: CardId[]; put: (cards: CardId[]) => void }[] = [
    { cards: s.deck, put: (cards) => (s.deck = cards) },
  ];
  for (const [other, st] of s.seats.entries()) {
    const module = rules.factions[st.faction];
    if (other !== seat && module?.imagined) st.own = module.imagined(st.own, (x) => mixed(x, (y) => y));
    const hand = s.hands[other] ?? [];
    if (other !== seat && !module?.openHand)
      hidden.push({ cards: hand, put: (cards) => (s.hands[other] = cards) });
    for (const [name, cards] of Object.entries(st.piles)) {
      const visibility = module?.piles?.[name];
      if (visibility === 'all' || (visibility === 'owner' && other === seat)) continue;
      hidden.push({ cards, put: (dealt) => (st.piles[name] = dealt) });
    }
  }
  // Cards at the Black Market that this seat didn't put there.
  const unknown = (s.market ?? []).filter((x) => x.by !== seat);
  hidden.push({
    cards: unknown.map((x) => x.card),
    put: (cards) => {
      for (const [i, x] of unknown.entries()) x.card = cards[i] as CardId;
    },
  });
  const top = s.deck.at(-1);
  const dealt: CardId[][] = hidden.map(() => []);
  for (const back of ['quest', 'plain', 'frog']) {
    const alike = hidden.map((h) => h.cards.filter((id) => backOf(id) === back));
    const cards = mixed(alike.flat(), (id) => id);
    for (const [i, own] of alike.entries()) dealt[i]?.push(...cards.splice(0, own.length));
  }
  for (const [i, h] of hidden.entries()) h.put(dealt[i] ?? []);
  // Everyone sees the back of the card on top of the deck.
  s.deck = mixed(s.deck, (id) => id);
  const like = top ? s.deck.findLastIndex((id) => backOf(id) === backOf(top)) : -1;
  if (like >= 0) s.deck.push(...s.deck.splice(like, 1));

  const ruins = Object.values(s.board).flatMap(({ ruin }) =>
    ruin && !ruin.seenBy?.includes(seat) ? [ruin] : [],
  );
  const items = mixed(
    ruins.flatMap((r) => r.items),
    ({ id }) => id,
  );
  for (const ruin of ruins) ruin.items = items.splice(0, ruin.items.length);
  s.rng = rng;
  return s;
}
