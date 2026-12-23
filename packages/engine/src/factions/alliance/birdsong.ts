import type { FrameHandler } from '../../core/module.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { together, unavailable } from '../choices.ts';
import { revoltChoices, takeRevolt } from './revolt.ts';
import { refusedSpreads, spreadChoices, takeSpread } from './sympathy.ts';

/**
 * Law 8.4: all revolts, then all sympathy. One menu, where spreading sympathy ends the first step. It is shown even if
 * nothing can be done, because others can't know that.
 */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const mayRevolt = f.step === 'start';
    const { options, unavailable: missing } = together([
      mayRevolt
        ? revoltChoices(c, seat)
        : unavailable('revolt', 'You can only revolt before you spread sympathy.', '8.4'),
      spreadChoices(c, seat),
      sharedActions(c, seat),
    ]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '8.4',
      prompt: options.some((o) => o.action === 'revolt')
        ? 'Revolt or spread sympathy, as often as you can. Revolts come first.'
        : mayRevolt
          ? 'Spread sympathy, as often as you can.'
          : 'Spread more sympathy, or go on.',
      options: [...options, { id: 'end', action: 'end', label: 'Go to Daylight' }],
      unavailable: missing,
      refused: refusedSpreads(c, seat),
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    if (o.action === 'revolt') return takeRevolt(c, seat, o, param);
    c.goto('spread');
    takeSpread(c, seat, o, param);
  },
};
