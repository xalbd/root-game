import type { FrameHandler } from '../../core/module.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf } from '../../rules/queries.ts';
import { together } from '../choices.ts';
import { drawCount } from './board.ts';
import { ownOf, pileOf, REVEALED, zoneOf } from './state.ts';

/** Law 10.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      for (const card of [...pileOf(c, seat, REVEALED)])
        c.emit({ type: 'cardMoved', card, from: zoneOf(seat, REVEALED), to: { zone: 'hand', seat } });
      return c.goto('craft');
    }
    const { options, unavailable } = together([craftOptions(c, seat), sharedActions(c, seat)]);
    // Only an empty hand may skip the question. Anything else would tell the others.
    if (f.step === 'draw' || (handOf(c, seat).length === 0 && options.length === 0)) {
      c.pop();
      return drawAndDiscard(c, seat, drawCount(c, seat), '10.6.3');
    }
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '10.6.2',
      prompt: `Craft with your ${ownOf(c, seat).outcast} gardens, or end your turn.`,
      options: [...options, { id: 'end', action: 'end', label: 'End turn' }],
      unavailable,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.goto('draw');
    craftCard(c, seat, o);
  },
};
