import { getCard } from '../../content/index.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { Seat, Suit } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { together } from '../choices.ts';
import { SUITS } from './board.ts';
import { acolytesOf, conspiracies, refusedConspiracies, takeConspiracy } from './conspiracies.ts';
import { LOST_SOULS, ownOf, pileOf, zoneOf } from './state.ts';

/** Law 10.4. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      adjustOutcast(c, seat);
      for (const card of [...pileOf(c, seat, LOST_SOULS)]) discard(c, seat, card, zoneOf(seat, LOST_SOULS)); // 10.4.2
      return c.goto('conspire');
    }
    const { options, unavailable } = together([conspiracies(c, seat), sharedActions(c, seat)]);
    if (options.length === 0) return c.pop();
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

/** Law 10.4.1. Birds don't count. */
function adjustOutcast(c: Ctx, seat: Seat) {
  const count = (suit: Suit) =>
    pileOf(c, seat, LOST_SOULS).filter((card) => getCard(card).suit === suit).length;
  const most = Math.max(...SUITS.map(count));
  const leading = SUITS.filter((suit) => count(suit) === most);
  const { outcast } = ownOf(c, seat);
  const suit = (leading.length === 1 ? leading[0] : outcast) as Suit;
  c.emit({ type: 'faction', seat, event: { type: 'outcast', suit, hated: suit === outcast } });
}
