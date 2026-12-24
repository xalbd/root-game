import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import { controllerOf } from '../../core/hirelings.ts';
import {
  type Ctx,
  clearingAt,
  type FrameHandler,
  type Game,
  type Movement,
  type Removal,
  type Trigger,
} from '../../core/module.ts';
import type { CardId, ClearingId, Frame, Seat } from '../../core/types.ts';
import { askForCard, drawCards, showHand, subjectCard } from '../../rules/cards.ts';
import { handOf, isEnemy, isOfClearing, placeName, suitsOf } from '../../rules/queries.ts';
import { isSympathetic } from './board.ts';
import { addSupporter, gainZone, isFull } from './supporters.ts';

type Outrage = {
  /** The Alliance. */
  seat: Seat;
  payer: Seat;
  /** One card for each, all still to be paid. */
  clearings: ClearingId[];
  why: 'removed' | 'moved';
};
const trigger = (g: Game, data: Outrage, because: Seat): Trigger => ({
  because,
  kind: 'alliance.outrage',
  step: 'next',
  data,
  label: `Outrage in ${data.clearings.map((at) => placeName(g, at)).join(', ')}`,
});

/** Law 8.2.6: one card for each token. All in one trigger, since nobody cares about the order between them. */
export function outrageAtRemoval(g: Game, seat: Seat, { pieces }: Removal): Trigger[] {
  const lost = pieces.filter((p) => p.seat === seat && p.name === 'sympathy' && p.by !== seat);
  return [...Map.groupBy(lost, (p) => controllerOf(g.s, p.by))].flatMap(([payer, tokens]) =>
    payer === null || payer === seat
      ? []
      : trigger(g, { seat, payer, clearings: tokens.map((p) => p.at), why: 'removed' }, seat),
  );
}

/**
 * Law 8.2.6: one card for a move, however many warriors. Whoever's warriors they are pays, even if somebody else forced
 * them (1.5.5), so the Alliance's own warriors never cause it (FAQ on 8.2.6). A pawn is no warrior. For a hireling its
 * controller pays (22.3.7), and nobody if it has none (our ruling).
 */
export function outrageAtMove(g: Game, seat: Seat, { to, pieces }: Movement): Trigger[] {
  const at = clearingAt(to);
  if (at === null || !isSympathetic(g, seat, at)) return [];
  const movers = new Set(pieces.filter((p) => p.kind === 'warrior').map((p) => controllerOf(g.s, p.seat)));
  return [...movers].flatMap((payer) =>
    payer === null || payer === seat ? [] : trigger(g, { seat, payer, clearings: [at], why: 'moved' }, payer),
  );
}

/** Law 8.2.6, before it is too late to do something else. */
export function foretellOutrage(g: Game, seat: Seat, who: Seat, option: Option) {
  const { action, subject, from, to, target } = option;
  const owed = (at: ClearingId) =>
    `owe the Alliance a ${suitsOf(g, at).join(' or ')} or bird card for Outrage.`;
  const [origin, end] = [from && 'clearing' in from && from.clearing, to && 'clearing' in to && to.clearing];
  // Replacing one where it stands is no move.
  if (subject?.type === 'warrior' && origin && end && origin !== end && isSympathetic(g, seat, end))
    return `There is sympathy there, so ${controllerOf(g.s, subject.seat) === who ? 'you' : 'the owner of the warriors'} will ${owed(end)}`;
  // Along with a pawn. Their own faction pays, unless it is the Alliance.
  if (
    subject?.type === 'pawn' &&
    target !== undefined &&
    target !== seat &&
    end &&
    isSympathetic(g, seat, end)
  )
    return `There is sympathy there, so the owner of the warriors that come along will ${owed(end)}`;
  if (action === 'craft' && subject?.type === 'card' && isEnemy(g, who, seat)) {
    const lost = clearedBy(g, subject.card).filter((at) => isSympathetic(g, seat, at));
    const [only] = lost;
    if (!only) return null;
    return lost.length === 1
      ? `It removes sympathy, so you will ${owed(only)}`
      : `It removes ${lost.length} sympathy, so you will owe the Alliance a matching card for each of them, for Outrage.`;
  }
  if (target !== seat) return null;
  if (subject?.type === 'piece' && subject.name === 'sympathy' && origin) return `You will ${owed(origin)}`;
  // A battle, also one that a card allows. A strike names a piece.
  if (!subject && end && isSympathetic(g, seat, end))
    return `If you remove the sympathy, you will ${owed(end)}`;
  return null;
}

function clearedBy(g: Game, card: CardId): ClearingId[] {
  const info = getCard(card);
  return (info.kind === 'effect' && g.rules.effects[info.effect]?.clears?.(g)) || [];
}

export const outrage: FrameHandler = {
  enter(c, f) {
    const { seat, payer, clearings, why } = f.data as Outrage;
    const [at] = clearings;
    if (at === undefined) return c.pop();
    c.emit({ type: 'faction', seat, event: { type: 'outrage', payer, at } });
    const suits = suitsOf(c, at).join(' or ');
    const fits = (card: string) => isOfClearing(c, card, at);
    const did = why === 'moved' ? 'entered' : 'removed sympathy in';
    const canPay = handOf(c, payer).some(fits);
    const wasted = isFull(c, seat) ? ' Their stack is full, so it will be discarded.' : '';
    const asked = askForCard(c, {
      seat: payer,
      kind: 'alliance.outrage',
      lawRef: '8.2.6',
      prompt: canPay
        ? `Outrage! You ${did} ${placeName(c, at)}. Give the Alliance a ${suits} or bird card.${wasted}`
        : `Outrage in ${placeName(c, at)}! No ${suits} or bird card, so show the Alliance your hand.`,
      action: 'give',
      verb: 'Give',
      to: gainZone(c, seat),
      fits,
      // Whoever has a card must give it. Everyone else is asked too, so that others can't tell before the answer.
      ...(canPay
        ? {}
        : { decline: 'Show your hand to the Alliance', none: `You have no ${suits} or bird card.` }),
    });
    // An empty hand is no secret, and there is nothing to show.
    if (!asked) {
      paid(c, f);
      c.emit({ type: 'named', seat, name: 'Outrage without a card to give' });
      drawCards(c, seat, 1, gainZone(c, seat));
    }
  },
  answer(c, f, _d, o) {
    const { seat, payer } = f.data as Outrage;
    paid(c, f);
    if (o.action === 'give') return addSupporter(c, seat, payer, subjectCard(o));
    c.emit({ type: 'named', seat, name: 'Outrage without a matching card' });
    showHand(c, payer, seat);
    drawCards(c, seat, 1, gainZone(c, seat));
  },
};

/** Before the card moves, so that this is over whatever happens next. */
function paid(c: Ctx, f: Frame) {
  const data = f.data as Outrage;
  c.goto('next', { ...data, clearings: data.clearings.slice(1) } satisfies Outrage);
}
