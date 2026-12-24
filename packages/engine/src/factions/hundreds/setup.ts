import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { fillRuins } from '../../rules/ruins.ts';
import { cornerOptions, startingCorners } from '../corners.ts';
import { STRONGHOLD, WARLORD } from './board.ts';

const GARRISON = 4;

/** Law 14.3. The Stubborn mood is where their own state starts. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const corners = startingCorners(c, seat);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return garrison(c, seat, only);
    c.ask({
      seat,
      kind: 'hundreds.corner',
      lawRef: '14.3.2',
      prompt: 'Choose the corner where your warlord starts.',
      options: cornerOptions(seat, corners, {
        type: 'piece',
        seat,
        kind: 'warrior',
        name: WARLORD,
      }),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no corner`);
    garrison(c, seat, o.to.clearing);
  },
};

function garrison(c: Ctx, seat: Seat, at: ClearingId) {
  c.pop();
  c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, WARLORD, at);
  placePieces(c, seat, 'warrior', at, GARRISON);
  placePieces(c, seat, STRONGHOLD, at);
  fillRuins(c); // 14.3.3
}
