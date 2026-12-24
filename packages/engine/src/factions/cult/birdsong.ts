import { getCard } from '../../content/index.ts';
import type { FrameHandler, Game } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { together } from '../choices.ts';
import { SUITS } from './board.ts';
import { acolytesOf, conspiracies, refusedConspiracies, takeConspiracy } from './conspiracies.ts';
import { LOST_SOULS, type Own, ownOf, pileOf, zoneOf } from './state.ts';

/** Law 10.4. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      const { outcast, hated } = nextOutcast(c, seat);
      if (outcast) c.emit({ type: 'faction', seat, event: { type: 'outcast', suit: outcast, hated } });
      for (const card of [...pileOf(c, seat, LOST_SOULS)]) discard(c, seat, card, zoneOf(seat, LOST_SOULS)); // 10.4.2
      return c.goto('conspire');
    }
    const shared = sharedActions(c, seat);
    const { options, unavailable } = together([conspiracies(c, seat), shared]);
    // What is missing may be a card in the hand, and skipping this would tell the others.
    if (options.length === 0 && shared.unavailable.length === 0) return c.pop();
    const { outcast, hated } = ownOf(c, seat);
    const acolytes = acolytesOf(c, seat);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '10.4.3',
      prompt: `Perform conspiracies in ${outcast} clearings, or go on. You have ${acolytes} ${acolytes === 1 ? 'acolyte' : 'acolytes'}${hated ? ', and the Outcast is Hated, so each costs 1 less' : ''}.`,
      options: [...options, { id: 'end', action: 'end', label: 'Go to Daylight' }],
      unavailable,
      refused: refusedConspiracies(c, seat),
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    takeConspiracy(c, seat, o, param);
  },
};

/** Law 10.4.1: where the marker goes with the Lost Souls as they are now. Birds don't count. */
export function nextOutcast(g: Game, seat: Seat): Own {
  const count = (suit: Suit) =>
    pileOf(g, seat, LOST_SOULS).filter((card) => getCard(card).suit === suit).length;
  const most = Math.max(...SUITS.map(count));
  const leading = SUITS.filter((suit) => count(suit) === most);
  const now = ownOf(g, seat).outcast;
  const outcast = (leading.length === 1 ? leading[0] : now) ?? now;
  return { outcast, hated: outcast === now };
}
