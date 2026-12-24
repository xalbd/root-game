import type { FrameHandler } from '../../core/module.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { score } from '../../rules/score.ts';
import { together } from '../choices.ts';
import { postsOf } from './board.ts';
import { BOXES, boxOf, FUNDS, fundsOf, keep, PAYMENTS, payIn, total } from './funds.ts';
import { priceOptions, setPrice } from './prices.ts';

const PROTECTION = 2;
const FUNDS_PER_POINT = 2;

/** Law 11.4. */
export const birdsong: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    c.pop();
    if (total(boxOf(c, seat, PAYMENTS)) === 0) {
      c.emit({ type: 'named', seat, name: 'Protectionism' }); // 11.4.1
      payIn(c, seat, PROTECTION);
    }
    if (postsOf(c, seat).length > 0) {
      score(c, [{ seat, points: Math.floor(fundsOf(c, seat) / FUNDS_PER_POINT), reason: 'dividends' }]); // 11.4.2
    }
    for (const box of BOXES) if (box !== FUNDS) keep(c, seat, { ...boxOf(c, seat, box) }, box, FUNDS); // 11.4.3
  },
};

/** Law 11.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      c.goto('prices');
      return drawAndDiscard(c, seat, 0, '11.6.1');
    }
    const { options, unavailable } = together([
      { options: priceOptions(c, seat), unavailable: [] },
      sharedActions(c, seat, true),
    ]);
    c.ask({
      seat,
      kind: 'riverfolk.prices',
      lawRef: '11.6.2',
      prompt: 'Change what your services cost, or end your turn.',
      options: [...options, { id: 'end', action: 'end', label: 'End turn' }],
      unavailable,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    setPrice(c, seat, o);
  },
};
