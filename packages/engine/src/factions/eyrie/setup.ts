import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { cornerOptions, startingCorners } from '../corners.ts';
import { askForLeader, takeLeader } from './leaders.ts';

function settle(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, 'roost', at);
  placePieces(c, seat, 'warrior', at, 6);
  c.goto('leader');
}

export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'leader')
      return askForLeader(c, seat, { kind: 'eyrie.leader', lawRef: '7.3.3', prompt: 'Choose your leader' });
    const corners = startingCorners(c, seat);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return settle(c, seat, only);
    c.ask({
      seat,
      kind: 'eyrie.corner',
      lawRef: '7.3.2',
      prompt: 'Choose the corner where you start, with a roost and six warriors',
      options: cornerOptions(seat, corners, { type: 'piece', seat, kind: 'building', name: 'roost' }),
      unavailable: [],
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
