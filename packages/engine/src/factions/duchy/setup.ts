import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { adjacentTo } from '../../rules/queries.ts';
import { cornerOptions, startingCorners } from '../corners.ts';
import { TUNNEL } from './board.ts';

/** Law 12.3.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const corners = startingCorners(c);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return surface(c, seat, only);
    c.ask({
      seat,
      kind: 'duchy.corner',
      lawRef: '12.3.3',
      prompt:
        'Choose the corner where you start, with a tunnel and two warriors. Each clearing next to it gets two more.',
      options: cornerOptions(seat, corners, { type: 'warrior', seat }),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no corner`);
    surface(c, seat, o.to.clearing);
  },
};

function surface(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, 'warrior', at, 2);
  placePieces(c, seat, TUNNEL, at);
  // Without a seat, this leaves out the Burrow.
  for (const next of adjacentTo(c, at)) placePieces(c, seat, 'warrior', next, 2);
  c.pop();
}
