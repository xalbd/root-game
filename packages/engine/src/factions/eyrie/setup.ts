import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { cornerOptions, settle as settleAt, startsFor } from '../corners.ts';
import { isAdvanced, refusedHomelands, type Wish } from '../homelands.ts';
import { askForLeader, takeLeader } from './leaders.ts';

function settle(c: Ctx, seat: Seat, at: ClearingId) {
  settleAt(c, seat, at);
  placePieces(c, seat, 'roost', at);
  placePieces(c, seat, 'warrior', at, 6);
  c.goto('leader');
}

const HOMELAND: Wish = { pieces: ['roost', 'warrior'], onEdge: true, between: 2 };

export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'leader')
      return askForLeader(c, seat, { kind: 'eyrie.leader', lawRef: '7.3.3', prompt: 'Choose your leader' });
    const corners = startsFor(c, seat, HOMELAND);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return settle(c, seat, only);
    c.ask({
      seat,
      kind: 'eyrie.corner',
      lawRef: isAdvanced(c) ? '19.8.3.2' : '7.3.2',
      prompt: isAdvanced(c)
        ? 'Choose your homeland on the map edge, with a roost and six warriors'
        : 'Choose the corner where you start, with a roost and six warriors',
      options: cornerOptions(seat, corners, { type: 'piece', seat, kind: 'building', name: 'roost' }),
      unavailable: [],
      ...(isAdvanced(c) && { refused: refusedHomelands(c, seat, HOMELAND, corners, { piece: 'roost' }) }),
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'chooseLeader') {
      takeLeader(c, seat, o);
      return c.pop();
    }
    if (o.to?.at === 'clearing') settle(c, seat, o.to.clearing);
  },
};
