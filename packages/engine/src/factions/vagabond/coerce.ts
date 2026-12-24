import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, Item, Seat } from '../../core/types.ts';
import { cardOptions, spend, subjectCard } from '../../rules/cards.ts';
import { handOf, matchesClearing, suitsOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { CHARACTERS } from './board.ts';
import { menu, perform } from './daylight.ts';
import { COERCED } from './items.ts';
import { characterOf, clearingOf, hereOf, isSpent, ONCE, ownOf, record, useUp } from './state.ts';

/*
 * Law 26.12.2: once per turn the Jailor spends a card, which counts as exhausting any item. The card is chosen first,
 * then what to do with it. Only then is it spent.
 */

const LAW = '26.12.2';
const TOLL = 1;
/** Every kind that anything can be done with. */
const ITEMS = [...new Set(Object.values(CHARACTERS).flatMap((x) => x.items))];

/** The game as it would be once this card counts as this item. */
export function pretend(g: Game, seat: Seat, card: CardId, item: Item): Game {
  const seats = g.s.seats.with(seat, {
    ...(g.s.seats[seat] as Game['s']['seats'][number]),
    own: { ...ownOf(g, seat), coerced: item, usedIn: g.s.turn.number },
  });
  const hands = g.s.hands.with(
    seat,
    handOf(g, seat).filter((x) => x !== card),
  );
  return { ...g, s: { ...g.s, seats, hands } };
}
/** Whether what an option exhausts includes the card. */
export const usesCard = (o: Option): boolean =>
  (o.costs ?? []).some(({ subject }) => subject.type === 'item' && subject.id === COERCED) ||
  o.id.split(/[:+]/).includes(COERCED);

/** The cards that the Jailor may spend here, or why there are none. */
export function cardsToCoerce(g: Game, seat: Seat): CardId[] {
  const here = clearingOf(g, seat);
  if (characterOf(g, seat) !== 'jailor' || here === null || isSpent(g, seat)) return [];
  return handOf(g, seat).filter((card) => matchesClearing(g, card, here));
}

export const coerceOptions = (cards: CardId[], seat: Seat): Option[] =>
  cardOptions(cards, 'coerce', 'Spend', { zone: 'hand', seat }, { zone: 'discard' });

export function coercing(g: Game, seat: Seat): Choices {
  if (characterOf(g, seat) !== 'jailor') return { options: [], unavailable: [] };
  const no = (reason: string) => unavailable('coerce', reason, LAW);
  if (isSpent(g, seat)) return no(ONCE);
  if (clearingOf(g, seat) === null) return no("You're in a forest. Move into a clearing first.");
  const cards = cardsToCoerce(g, seat);
  if (cards.length === 0) return no("You have no card that matches your clearing's suit.");
  const useful = cards.filter((card) =>
    ITEMS.some((item) => menu(pretend(g, seat, card, item), seat).options.some(usesCard)),
  );
  return orElse(coerceOptions(useful, seat), () => no('No item would let you do anything here.'));
}

export const takeCoerce = (c: Ctx, o: Option) =>
  c.push('vagabond.coerce', 'ask', { card: subjectCard(o) } satisfies Coerced);
type Coerced = { card: CardId };

/** Spend the card. It counts as the item until something exhausts it. */
export function startCoerce(c: Ctx, seat: Seat, card: CardId, item: Item) {
  c.emit({ type: 'named', seat, name: 'Coerce' });
  spend(c, seat, card, suitsOf(c, hereOf(c, seat)));
  useUp(c, seat);
  record(c, seat, { type: 'coerced', item });
}
/** "After the action that it prompts or adds to, you lose 1 victory point." */
export function endCoerce(c: Ctx, seat: Seat) {
  if (ownOf(c, seat).coerced) record(c, seat, { type: 'coercedUsed' });
  score(c, [{ seat, points: -TOLL, reason: 'Coerce' }]);
}

/** Everything that some item would allow, once each. A quest can take the card as either of its items. */
function choicesWith(g: Game, seat: Seat, card: CardId): Option[] {
  const found = new Map<string, Option>();
  for (const item of ITEMS) {
    for (const o of menu(pretend(g, seat, card, item), seat).options) {
      if (!usesCard(o)) continue;
      const key = o.action === 'quest' ? `${item}:${o.id}` : o.id;
      if (found.has(key)) continue;
      const costs = (o.costs ?? []).filter(
        ({ subject }) => subject.type !== 'item' || subject.id !== COERCED,
      );
      found.set(key, {
        ...o,
        id: `${item}:${o.id}`,
        ...(o.action === 'quest' && { label: `${o.label}, with the card as the ${item}` }),
        costs: [{ subject: { type: 'card', card }, from: { at: 'hand', seat }, count: 1 }, ...costs],
      });
    }
  }
  return [...found.values()];
}

export const coerce: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'after') {
      c.pop();
      return endCoerce(c, seat);
    }
    c.ask({
      seat,
      kind: 'vagabond.coerce',
      lawRef: LAW,
      prompt: `${getCard((f.data as Coerced).card).name} counts as exhausting any item. What do you do with it? You lose 1 point afterwards.`,
      options: [
        ...choicesWith(c, seat, (f.data as Coerced).card),
        { id: 'back', action: 'back', label: 'Do something else' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (o.action === 'back') return c.pop();
    const [item, ...rest] = o.id.split(':');
    startCoerce(c, seat, (f.data as Coerced).card, item as Item);
    c.goto('after');
    const id = rest.join(':');
    const chosen = menu(c, seat).options.find((x) => x.id === id);
    if (!chosen) throw new Error(`${o.id} is not possible`);
    perform(c, seat, chosen, param);
  },
};
