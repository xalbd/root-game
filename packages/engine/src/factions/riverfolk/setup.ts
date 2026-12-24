import type { FrameHandler } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, riverside } from '../../rules/queries.ts';
import { payIn } from './funds.ts';
import { arePricesSet, priceOptions, setPrice } from './prices.ts';

const STARTING_WARRIORS = 4;
const STARTING_FUNDS = 3;

/** Law 11.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat, left = STARTING_WARRIORS } = f.data as { seat: Seat; left?: number };
    if (f.step === 'prices') {
      const isDone = arePricesSet(c, seat);
      return c.ask({
        seat,
        kind: 'riverfolk.firstPrices',
        lawRef: '11.3.5',
        prompt: 'Set what each of your services costs. You can change it at the end of each of your turns.',
        options: [
          ...priceOptions(c, seat),
          ...(isDone ? [{ id: 'continue', action: 'continue', label: 'Keep these costs' }] : []),
        ],
        unavailable: [],
      });
    }
    if (left === 0) {
      payIn(c, seat, STARTING_FUNDS); // 11.3.4
      return c.goto('prices');
    }
    c.ask({
      seat,
      kind: 'riverfolk.start',
      lawRef: '11.3.2',
      prompt: `Place your first warriors in any clearings on the river (${left} left).`,
      options: riverside(c)
        .filter((at) => canPlace(c, seat, 'warrior', at))
        .map((at) => ({
          id: `start:${at}`,
          action: 'start',
          label: 'Place a warrior',
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          to: inClearing(at),
        })),
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    if (o.action === 'continue') return c.pop();
    if (o.action === 'price') return setPrice(c, seat, o);
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
    const { left = STARTING_WARRIORS } = f.data as { left?: number };
    c.goto('place', { seat, left: left - 1 });
    placePieces(c, seat, 'warrior', o.to.clearing);
  },
};
