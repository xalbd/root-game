import type { Ctx, FrameHandler } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { placePieces } from '../rules/pieces.ts';
import { canPlace, inSupply } from '../rules/queries.ts';

type Muster = { seat: Seat; places: Record<ClearingId, number>; lawRef: string };

/**
 * Warriors in several clearings at once, so many in each. With too few left, the player chooses where they go
 * (Law 1.5.4). `kind` is the name of the frame and of its question.
 */
export const musterIn = (c: Ctx, kind: string, data: Muster) => c.push(kind, 'place', data);

export const muster: FrameHandler = {
  enter(c, f) {
    const { seat, places, lawRef } = f.data as Muster;
    const open = Object.entries(places).filter(([at, n]) => n > 0 && canPlace(c, seat, 'warrior', at));
    const wanted = open.reduce((sum, [, n]) => sum + n, 0);
    const total = Math.min(wanted, inSupply(c, seat, 'warrior'));
    if (total === 0 || total === wanted) {
      c.pop();
      for (const [at, n] of open) placePieces(c, seat, 'warrior', at, n);
      return;
    }
    const them = total === 1 ? 'it' : 'them';
    c.ask({
      seat,
      kind: f.kind,
      lawRef,
      prompt: `You have only ${total === 1 ? 'one warrior' : `${total} warriors`} left. Choose where to place ${them}.`,
      options: [
        {
          id: 'muster',
          action: 'muster',
          label: `Place ${them}`,
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          param: { type: 'allocate', total, max: Object.fromEntries(open) },
        },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    c.pop();
    for (const [at, n] of Object.entries(param as Record<ClearingId, number>))
      if (n > 0) placePieces(c, seat, 'warrior', at, n);
  },
};
