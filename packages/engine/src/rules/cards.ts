import { getCard } from '../content/index.ts';
import type { Option, Place } from '../core/decisions.ts';
import type { Ctx, FrameHandler } from '../core/module.ts';
import type { CardId, Json, Seat, Zone } from '../core/types.ts';
import { factionOf } from './hooks.ts';
import { handOf } from './queries.ts';

export const HAND_LIMIT = 5;

/** Law 2.1. The runtime reshuffles an empty deck by itself. Returns the card, or null if there are none at all. */
export function drawInto(c: Ctx, to: Zone): CardId | null {
  const card = c.s.deck.at(-1);
  if (card === undefined) return null;
  c.emit({ type: 'cardMoved', card, from: { zone: 'deck' }, to });
  return card;
}
export function drawCards(c: Ctx, seat: Seat, count = 1) {
  for (let i = 0; i < count; i++) drawInto(c, { zone: 'hand', seat });
}

/**
 * Spend or discard a card (Law 21.5, 21.31), from the hand unless you say otherwise. A dominance card always ends
 * up beside the map instead of in the discard pile (3.3.3).
 */
export function discard(c: Ctx, seat: Seat, card: CardId, from: Zone = { zone: 'hand', seat }) {
  c.emit({ type: 'cardMoved', card, from, to: { zone: 'discard' } });
}

/** From one hand to another, or into a pile. Only giver and receiver see it, unless the pile is open. */
export function giveCard(c: Ctx, from: Seat, card: CardId, to: Zone) {
  c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat: from }, to });
}

/** Law 21.22. Does nothing if the hand is empty. */
export function takeRandomCard(c: Ctx, from: Seat, to: Zone): CardId | null {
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
}
/**
 * Ask a player for a card from their hand. Returns false without asking if the hand is empty. Otherwise the player is
 * asked even if no card fits, or only one does, because skipping the question would tell everyone so.
 */
export function askForCard(c: Ctx, r: CardRequest): boolean {
  const { seat, kind, lawRef, prompt, action } = r;
  const hand = handOf(c, seat);
  if (hand.length === 0) return false;
  const cards = hand.filter(r.fits);
  // Everyone can see that there is nothing to ask (11.2.3).
  if (cards.length === 0 && r.decline && factionOf(c, seat).openHand) return false;
  if (cards.length === 0 && !r.decline) throw new Error(`seat ${seat} has no card for ${kind}`);
  c.ask({
    seat,
    kind,
    lawRef,
    prompt,
    options: [
      ...cardOptions(cards, action, r.verb, { zone: 'hand', seat }, r.to),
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
