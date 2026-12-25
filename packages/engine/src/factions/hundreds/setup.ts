import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { fillRuins } from '../../rules/ruins.ts';
import { cornerOptions, settle, startsFor } from '../corners.ts';
import { isAdvanced, refusedHomelands, type Wish } from '../homelands.ts';
import { STRONGHOLD, WARLORD } from './board.ts';

const GARRISON = 4;

const HOMELAND: Wish = { pieces: [WARLORD, STRONGHOLD], onEdge: true, between: 2 };

/** Law 14.3. The Stubborn mood is where their own state starts. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const corners = startsFor(c, seat, HOMELAND);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return garrison(c, seat, only);
    c.ask({
      seat,
      kind: 'hundreds.corner',
      lawRef: isAdvanced(c) ? '19.8.3.2' : '14.3.2',
      prompt: isAdvanced(c)
        ? 'Choose your homeland on the map edge, where your warlord starts.'
        : 'Choose the corner where your warlord starts.',
      options: cornerOptions(seat, corners, {
        type: 'piece',
        seat,
        kind: 'warrior',
        name: WARLORD,
      }),
      unavailable: [],
      ...(isAdvanced(c) && { refused: refusedHomelands(c, seat, HOMELAND, corners, { piece: WARLORD }) }),
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no corner`);
    garrison(c, seat, o.to.clearing);
  },
};

function garrison(c: Ctx, seat: Seat, at: ClearingId) {
  c.pop();
  settle(c, seat, at);
  placePieces(c, seat, WARLORD, at);
  placePieces(c, seat, 'warrior', at, GARRISON);
  placePieces(c, seat, STRONGHOLD, at);
  fillRuins(c); // 14.3.3
}
