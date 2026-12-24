import type { FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { adjacentTo } from '../../rules/queries.ts';
import { musterIn } from '../muster.ts';
import { PLOT } from './board.ts';
import { say } from './plots.ts';
import { plotAt } from './state.ts';

type Loss = { seat: Seat; at: ClearingId };

/** Law 13.7.4. An exposed plot is no longer in the state by now, so that nothing comes of it (13.2.4). */
export const lossTriggers = (g: Game, seat: Seat, { pieces }: Removal): Trigger[] =>
  pieces
    .filter((p) => p.seat === seat && p.name === PLOT && plotAt(g, seat, p.at))
    .map(({ at }) => ({
      because: seat,
      kind: 'corvid.lost',
      step: 'lose',
      data: { seat, at } satisfies Loss,
      label: 'Raid (the Corvids place warriors)',
      ...(plotAt(g, seat, at)?.plot !== 'raid' && { independent: true }),
    }));

export const lost: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as Loss;
    const plot = plotAt(c, seat, at)?.plot;
    c.pop();
    if (!plot) return;
    say(c, seat, { type: 'plotLost', at, plot });
    if (plot !== 'raid') return;
    const places = Object.fromEntries(adjacentTo(c, at).map((next) => [next, 1]));
    musterIn(c, 'corvid.muster', { seat, places, lawRef: '13.7.4' });
  },
};
