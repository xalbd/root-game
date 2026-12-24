import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { canPlace, inSupply } from '../../rules/queries.ts';

type Muster = { seat: Seat; places: ClearingId[]; lawRef: string };

/** One warrior in each of these clearings. With too few left, the Corvids choose where (Law 1.5.4). */
export const musterIn = (c: Ctx, data: Muster) => c.push('corvid.muster', 'place', data);

export const muster: FrameHandler = {
  enter(c, f) {
    const { seat, places, lawRef } = f.data as Muster;
    const open = places.filter((at) => canPlace(c, seat, 'warrior', at));
    const total = Math.min(open.length, inSupply(c, seat, 'warrior'));
    if (total === 0 || total === open.length) {
      c.pop();
      for (const at of open) placePieces(c, seat, 'warrior', at);
      return;
    }
    c.ask({
      seat,
      kind: 'corvid.muster',
      lawRef,
      prompt: `You have only ${total === 1 ? 'one warrior' : `${total} warriors`} left. Choose where to place ${total === 1 ? 'it' : 'them'}.`,
      options: [
        {
          id: 'muster',
          action: 'muster',
          label: 'Place them',
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          param: { type: 'allocate', total, max: Object.fromEntries(open.map((at) => [at, 1])) },
        },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    c.pop();
    for (const [at, n] of Object.entries(param as Record<ClearingId, number>))
      if (n > 0) placePieces(c, seat, 'warrior', at);
  },
};
