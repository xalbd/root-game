import type { FrameHandler } from '../../core/module.ts';
import { moveOptions, takeMove } from '../../rules/actions.ts';
import { refusedMoves } from '../../rules/refusals.ts';

/**
 * Law 6.5.2: the second of up to two moves. Nothing else is offered, because a March can't be interrupted (1.4.2).
 * What the first move set off has been resolved by now.
 */
export const march: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const moves = moveOptions(c, seat);
    if (moves.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'marquise.march',
      lawRef: '6.5.2',
      prompt: 'Your March has one more move. Take it, or stop here?',
      options: [...moves, { id: 'stop', action: 'stop', label: 'End the March' }],
      unavailable: [],
      refused: refusedMoves(c, seat),
    });
  },
  answer(c, _f, { seat }, o, param) {
    c.pop();
    if (o.action !== 'stop') takeMove(c, seat, o, param);
  },
};
