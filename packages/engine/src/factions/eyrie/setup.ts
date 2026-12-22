import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { cornersOf, oppositeOf } from '../../rules/queries.ts';
import { askForLeader, takeLeader } from './leaders.ts';

/** Law 7.3.2. */
function startingCorners(g: Game): ClearingId[] {
  const homes = g.s.seats.flatMap((s) => s.home ?? []);
  const free = cornersOf(g).filter((at) => !homes.includes(at));
  const opposite = free.filter((at) => homes.includes(oppositeOf(g, at) ?? ''));
  return opposite.length > 0 ? opposite : free;
}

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
    const corners = startingCorners(c);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return settle(c, seat, only);
    c.ask({
      seat,
      kind: 'eyrie.corner',
      lawRef: '7.3.2',
      prompt: 'Choose the corner where you start, with a roost and six warriors',
      options: corners.map((at) => ({
        id: `start:${at}`,
        action: 'start',
        label: 'Start here',
        subject: { type: 'piece', seat, kind: 'building', name: 'roost' },
        from: { at: 'supply', seat },
        to: inClearing(at),
      })),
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
