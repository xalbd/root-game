import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { adjacentTo } from '../../rules/queries.ts';
import { cornerOptions, garrison, settle, startsFor } from '../corners.ts';
import { askToSpread, isAdvanced, refusedHomelands, type Wish } from '../homelands.ts';
import { TUNNEL } from './board.ts';

const HOMELAND: Wish = { pieces: ['warrior', TUNNEL], between: 1 };

/** Law 12.3.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'followers') {
      const prompt = 'Place your next warrior beside your homeland, spread as evenly as possible.';
      const home = c.s.seats[seat]?.home;
      const around = home ? adjacentTo(c, home) : [];
      if (!askToSpread(c, seat, around, 5, { kind: 'duchy.followers', prompt })) c.pop();
      return;
    }
    const corners = startsFor(c, seat, HOMELAND);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return surface(c, seat, only);
    c.ask({
      seat,
      kind: 'duchy.corner',
      lawRef: isAdvanced(c) ? '19.8.3.2' : '12.3.3',
      prompt: isAdvanced(c)
        ? 'Choose your homeland, with a tunnel and two warriors. Five more go next to it.'
        : 'Choose the corner where you start, with a tunnel and two warriors. Each clearing next to it gets two more.',
      options: cornerOptions(seat, corners, { type: 'warrior', seat }),
      unavailable: [],
      ...(isAdvanced(c) && { refused: refusedHomelands(c, seat, HOMELAND, corners) }),
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no corner`);
    if (o.action === 'spread') return placePieces(c, seat, 'warrior', o.to.clearing);
    surface(c, seat, o.to.clearing);
  },
};

function surface(c: Ctx, seat: Seat, at: ClearingId) {
  settle(c, seat, at);
  placePieces(c, seat, 'warrior', at, 2);
  placePieces(c, seat, TUNNEL, at);
  if (isAdvanced(c)) return c.goto('followers');
  // Without a seat, this leaves out the Burrow.
  garrison(c, seat, adjacentTo(c, at), 2);
  c.pop();
}
