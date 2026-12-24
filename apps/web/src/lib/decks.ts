import { type CardInfo, getDeck, STANDARD } from '@root/engine';

/** What sets each deck apart, for whoever chooses one (Law 19.2). */
export const DECK_INTROS: Record<string, string> = {
  base: 'The deck of the base game, and the best one for a first game.',
  exiles:
    'All of these cards stay in front of you once they are crafted, and change what you can do. There are no favors, which clear a whole suit of enemies.',
  squires:
    'Many of these cards come back to your hand after they are used, or can be paid for with another card. There are no favors, which clear a whole suit of enemies.',
};

/** The cards that make a deck what it is, one of each. The others are in every deck. */
export function ownCards(deck: string): CardInfo[] {
  const other = new Set(deck === STANDARD.deck ? [] : getDeck(STANDARD.deck).map((card) => card.id));
  const own = getDeck(deck).filter((card) => card.kind === 'effect' && !other.has(card.id));
  return [...new Map(own.map((card) => [card.name + card.suit, card])).values()];
}
