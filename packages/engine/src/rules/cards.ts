import { getCard } from '../content/index.ts';
import type { Option, Place } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../core/module.ts';
import type { CardId, CardSuit, Json, Seat, Zone } from '../core/types.ts';
import { factionOf, first, isAutomaton } from './hooks.ts';
import { handOf, isOfSuit, wildBy } from './queries.ts';
import { score } from './score.ts';

export const HAND_LIMIT = 5;

/** Law 2.1. The runtime reshuffles an empty deck by itself. Returns the card, or null if there are none at all. */
export function drawInto(c: Ctx, to: Zone): CardId | null {
  const card = c.s.deck.at(-1);
  if (card === undefined) return null;
  c.emit({ type: 'cardMoved', card, from: { zone: 'deck' }, to });
  return card;
}
/**
 * With frog cards in the Pond, the player is asked where the first card comes from (Law 16.2.3.1), so the cards may only
 * be there in your next step.
 */
export function drawCards(c: Ctx, seat: Seat, count = 1, to: Zone = { zone: 'hand', seat }) {
  if (count <= 0) return;
  if (to.zone === 'hand' && isAutomaton(c, to.seat)) return insteadOfCards(c, to.seat);
  const other =
    to.zone === 'hand' && first(c, seat, (h, self) => h.insteadOfDrawing?.(c, self, count) ?? undefined);
  if (other) return c.push(other.kind, other.step, other.data);
  drawAnyway(c, seat, count, to);
}
/** Without asking whether something else is done instead. */
export function drawAnyway(c: Ctx, seat: Seat, count = 1, to: Zone = { zone: 'hand', seat }) {
  if (c.s.pond?.length) return c.push('draw', 'ask', { seat, count, to } satisfies Draw);
  for (let i = 0; i < count; i++) drawInto(c, to);
}
type Draw = { seat: Seat; count: number; to: Zone };
export const drawFrame: FrameHandler = {
  enter(c, f) {
    const { seat, count, to } = f.data as Draw;
    const top = c.s.pond?.at(-1);
    if (top === undefined) {
      c.pop();
      return drawAnyway(c, seat, count, to);
    }
    const first = count > 1 ? `the first of your ${count} cards` : 'your card';
    c.ask({
      seat,
      kind: 'card.draw',
      lawRef: '16.2.3.1',
      prompt: `Draw ${first} from the deck, or ${getCard(top).name} from the Pond?`,
      options: [
        {
          id: 'deck',
          action: 'drawFromDeck',
          label: 'Draw from the deck',
          from: { at: 'deck' },
          to: placeOf(to),
        },
        {
          id: 'pond',
          action: 'drawFromPond',
          label: `Draw ${getCard(top).name}`,
          subject: { type: 'card', card: top },
          from: { at: 'pond' },
          to: placeOf(to),
        },
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { count, to } = f.data as Draw;
    c.pop();
    const fromPond = o.id === 'pond';
    if (fromPond) c.emit({ type: 'cardMoved', card: subjectCard(o), from: { zone: 'pond' }, to });
    for (let i = fromPond ? 1 : 0; i < count; i++) drawInto(c, to);
  },
};

/**
 * Spend or discard a card (Law 21.5, 21.31), from the hand unless you say otherwise. A dominance card always ends
 * up beside the map instead of in the discard pile (3.3.3).
 */
export function discard(c: Ctx, seat: Seat, card: CardId, from: Zone = { zone: 'hand', seat }) {
  c.emit({ type: 'cardMoved', card, from, to: { zone: 'discard' } });
  if (from.zone === 'play') leavePlay(c, from.seat, card);
}

/** A crafted card of `owner` goes to the hand of `to`. */
export function takeFromPlay(c: Ctx, owner: Seat, card: CardId, to: Seat = owner) {
  c.emit({
    type: 'cardMoved',
    card,
    from: { zone: 'play', seat: owner },
    to: { zone: 'hand', seat: to },
  });
  leavePlay(c, owner, card);
}

/** Call it after a card has gone from the play area. */
function leavePlay(c: Ctx, seat: Seat, card: CardId) {
  const info = getCard(card);
  if (info.kind === 'effect') c.rules.effects[info.effect]?.leave?.(c, seat);
}

/** What makes a card good for these suits, if it isn't by itself. `spend` and `reveal` then use it up. */
const helperFor = (g: Game, seat: Seat, card: CardId, suits: readonly CardSuit[]) =>
  suits.some((suit) => isOfSuit(card, suit)) ? null : wildBy(g, seat, getCard(card).suit);
/** Call it after the card has gone. `suits` are those that it could be used for. */
export function useHelper(c: Ctx, seat: Seat, card: CardId, suits: readonly CardSuit[]) {
  const helper = helperFor(c, seat, card, suits);
  if (!helper) return;
  if (helper.per === 'card') discard(c, seat, helper.card, { zone: 'play', seat });
  else c.emit({ type: 'abilityUsed', seat, key: helper.card, card: helper.card });
}
/** Spend a card for its suit, after `matchesSuit` or `matchesClearing`. */
export function spend(c: Ctx, seat: Seat, card: CardId, suits: readonly CardSuit[], from?: Zone) {
  discard(c, seat, card, from);
  useHelper(c, seat, card, suits);
}
/** Reveal a card for its suit, in a pile of the faction. */
export function reveal(c: Ctx, seat: Seat, card: CardId, suits: readonly CardSuit[], to: Zone) {
  giveCard(c, seat, card, to);
  useHelper(c, seat, card, suits);
}
/** What a player should know about an option that uses a card for one of these suits. */
export function helperNote(g: Game, seat: Seat, card: CardId, suits: readonly CardSuit[]): string[] {
  const helper = helperFor(g, seat, card, suits);
  if (!helper) return [];
  const { name } = getCard(helper.card);
  const then = helper.per === 'card' ? `and ${name} is discarded` : `thanks to ${name}, once this turn`;
  return [`${getCard(card).name} counts as another suit, ${then}.`];
}

/** For an option without any other consequences. */
export const consequence = (notes: string[]): Pick<Option, 'consequences'> =>
  notes.length > 0 ? { consequences: notes } : {};

/** Rootbotics 2.8.1: a bot has no hand, so it scores a point whenever it would get cards. */
const insteadOfCards = (c: Ctx, seat: Seat) =>
  score(c, [{ seat, points: 1, reason: 'cards they have no hand for' }]);

/** From one hand to another, or into a pile. Only giver and receiver see it, unless the pile is open. */
export function giveCard(c: Ctx, from: Seat, card: CardId, to: Zone) {
  if (to.zone === 'hand' && isAutomaton(c, to.seat)) {
    discard(c, from, card);
    return insteadOfCards(c, to.seat);
  }
  c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat: from }, to });
}

/** Whether someone could take a card from this player. From a bot they draw one instead (Rootbotics 2.8.1). */
export const hasCardsToTake = (g: Game, seat: Seat): boolean =>
  isAutomaton(g, seat) || handOf(g, seat).length > 0;
/** Law 21.22. Does nothing if the hand is empty. */
export function takeRandomCard(c: Ctx, from: Seat, to: Zone): CardId | null {
  if (isAutomaton(c, from)) {
    if (to.zone === 'hand') drawCards(c, to.seat);
    return null;
  }
  const hand = handOf(c, from);
  if (hand.length === 0) return null;
  const card = hand[c.random(hand.length)] as CardId;
  giveCard(c, from, card, to);
  return card;
}

/** Law 21.22. Does nothing if the hand is empty. */
export function discardAtRandom(c: Ctx, seat: Seat) {
  const hand = handOf(c, seat);
  if (hand.length > 0) discard(c, seat, hand[c.random(hand.length)] as CardId);
}

/** Only where a card or a rule says so (Law 1.2.1). */
export function showHand(c: Ctx, seat: Seat, to: Seat) {
  c.emit({ type: 'handShown', seat, to, cards: [...handOf(c, seat)] });
}

export const placeOf = (z: Zone): Place => {
  if (z.zone === 'pile') return { at: 'pile', seat: z.seat, pile: z.pile };
  if (z.zone === 'hand' || z.zone === 'play') return { at: z.zone, seat: z.seat };
  return { at: z.zone };
};

/** One option per card. */
export function cardOptions(
  cards: readonly CardId[],
  action: string,
  verb: string,
  from: Zone,
  to: Zone,
): Option[] {
  return cards.map((card) => ({
    id: `${action}:${card}`,
    action,
    label: `${verb} ${getCard(card).name}`,
    subject: { type: 'card', card },
    from: placeOf(from),
    to: placeOf(to),
  }));
}
/** The card of an option from `cardOptions`. */
export function subjectCard(o: Option): CardId {
  if (o.subject?.type !== 'card') throw new Error(`${o.id} is not about a card`);
  return o.subject.card;
}

/** For a question that comes even without a card that fits. Not if the answer shows the hand. */
export const ASKED_ANYWAY = 'You are asked anyway, so that nobody can tell.';

interface CardRequest {
  seat: Seat;
  kind: string;
  lawRef: string;
  prompt: string;
  action: string;
  /** Goes before the card's name. */
  verb: string;
  to: Zone;
  fits: (card: CardId) => boolean;
  /** The label for not doing it. Leave it out if the player must, and then make sure that a card fits. */
  decline?: string;
  /** Told to the player if no card fits. */
  none?: string;
  /** Other choices that everybody can see. */
  more?: Option[];
}
/**
 * Ask a player for a card from their hand. Returns false without asking if the hand is empty. Otherwise the player is
 * asked even if no card fits, or only one does, because skipping the question would tell everyone so.
 */
export function askForCard(c: Ctx, r: CardRequest): boolean {
  const { seat, kind, lawRef, prompt, action, more = [] } = r;
  const hand = handOf(c, seat);
  if (hand.length + more.length === 0) return false;
  const cards = hand.filter(r.fits);
  // Everyone can see that there is nothing to ask (11.2.3).
  if (cards.length + more.length === 0 && r.decline && factionOf(c, seat).openHand) return false;
  if (cards.length + more.length === 0 && !r.decline) throw new Error(`seat ${seat} has no card for ${kind}`);
  c.ask({
    seat,
    kind,
    lawRef,
    prompt,
    options: [
      ...cardOptions(cards, action, r.verb, { zone: 'hand', seat }, r.to),
      ...more,
      ...(r.decline ? [{ id: 'decline', action: 'decline', label: r.decline }] : []),
    ],
    unavailable: cards.length === 0 && r.none ? [{ action, reason: r.none, lawRef }] : [],
  });
  return true;
}

/** Draw, then discard down to five. `law` is the faction's own rule for it, such as 6.6. */
export const drawAndDiscard = (c: Ctx, seat: Seat, draw: number, law: string) =>
  c.push('drawAndDiscard', 'draw', { seat, draw, law });

type Hand = { seat: Seat; draw: number; law: string };
export const drawAndDiscardFrame: FrameHandler = {
  enter(c, f) {
    const { seat, draw, law } = f.data as Hand;
    if (f.step === 'draw') {
      drawCards(c, seat, draw);
      return c.goto('discard');
    }
    const hand = handOf(c, seat);
    const over = hand.length - HAND_LIMIT;
    if (over <= 0) return c.pop();
    c.ask({
      seat,
      kind: 'hand.discard',
      lawRef: law,
      prompt: `Discard down to ${HAND_LIMIT} cards`,
      options: [
        {
          id: 'discard',
          action: 'discard',
          label: 'Discard',
          from: { at: 'hand', seat },
          to: { at: 'discard' },
          param: { type: 'subset', size: over, of: [...hand] },
        },
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, _o, param: Json | undefined) {
    const { seat } = f.data as Hand;
    c.emit({ type: 'named', seat, name: `More than ${HAND_LIMIT} cards` });
    for (const card of param as CardId[]) discard(c, seat, card);
    c.pop();
  },
};
