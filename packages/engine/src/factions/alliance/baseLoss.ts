import type { FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { isOfClearing, placeName } from '../../rules/queries.ts';
import { basesOf, isBase } from './board.ts';
import { CAPACITY, SUPPORTERS, stackOf, supportersOf } from './supporters.ts';

type Loss = { seat: Seat; clearings: ClearingId[] };

/** Law 8.2.4. The Alliance may want this before any Outrage, or somebody else after it. */
export function baseLossTriggers(g: Game, seat: Seat, { pieces }: Removal): Trigger[] {
  const clearings = pieces.filter((p) => p.seat === seat && isBase(p.name)).map((p) => p.at);
  if (clearings.length === 0) return [];
  const data: Loss = { seat, clearings };
  const where = clearings.map((at) => placeName(g, at)).join(', ');
  return [
    { because: seat, kind: 'alliance.baseLoss', step: 'losses', data, label: `Loss of the base in ${where}` },
  ];
}

export const baseLoss: FrameHandler = {
  enter(c, f) {
    const { seat, clearings } = f.data as Loss;
    if (f.step === 'losses') {
      c.goto('capacity');
      for (const at of clearings) {
        const lost = supportersOf(c, seat).filter((card) => isOfClearing(c, card, at));
        const officers = Math.ceil(seatOf(c, seat).boxed / 2);
        if (lost.length + officers > 0) c.emit({ type: 'named', seat, name: 'Base lost' });
        for (const card of lost) discard(c, seat, card, stackOf(seat));
        if (officers > 0) c.emit({ type: 'warriorsBoxed', seat, count: -officers });
      }
      return;
    }
    const cards = supportersOf(c, seat);
    const over = cards.length - CAPACITY;
    if (over <= 0 || basesOf(c, seat).length > 0) return c.pop();
    c.ask({
      seat,
      kind: 'alliance.supporters',
      lawRef: '8.2.4',
      prompt: `You have no bases left. Discard down to ${CAPACITY} supporters.`,
      options: [
        {
          id: 'discard',
          action: 'discard',
          label: 'Discard',
          from: { at: 'pile', seat, pile: SUPPORTERS },
          to: { at: 'discard' },
          param: { type: 'subset', size: over, of: [...cards] },
        },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    c.pop();
    c.emit({ type: 'named', seat, name: 'Too many supporters without a base' });
    for (const card of param as CardId[]) discard(c, seat, card, stackOf(seat));
  },
};
