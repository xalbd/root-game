import type { FrameHandler } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import {
  askForCard,
  getCard,
  matchesClearing,
  placeName,
  seatOf,
  spend,
  subjectCard,
  suitsOf,
  takeFromPlay,
} from '../../kit.ts';

/** "Return this to hand or spend a card matching the battle clearing." */
export const KEEP = 'keep-or-spend';
export type Keep = { seat: Seat; card: CardId; at: ClearingId };

export const keepOrSpend: FrameHandler = {
  enter(c, f) {
    const { seat, card, at } = f.data as Keep;
    if (!seatOf(c, seat).play.includes(card)) return c.pop();
    const { name } = getCard(card);
    const asked = askForCard(c, {
      seat,
      kind: KEEP,
      lawRef: '4.1.3',
      prompt: `Spend a card that matches ${placeName(c, at)} to keep ${name} in play, or return it to your hand.`,
      action: 'spend',
      verb: 'Spend',
      to: { zone: 'discard' },
      fits: (x) => matchesClearing(c, x, at),
      decline: `Return ${name} to your hand`,
      none: 'You have no card that matches. You are asked anyway, so that nobody can tell.',
    });
    if (asked) return;
    c.pop();
    takeFromPlay(c, seat, card);
  },
  answer(c, f, _d, o) {
    const { seat, card, at } = f.data as Keep;
    c.pop();
    if (o.action === 'decline') takeFromPlay(c, seat, card);
    else spend(c, seat, subjectCard(o), suitsOf(c, at));
  },
};
