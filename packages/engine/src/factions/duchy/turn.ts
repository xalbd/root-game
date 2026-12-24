import { getCard } from '../../content/index.ts';
import type { FrameHandler } from '../../core/module.ts';
import { discard, drawAndDiscard } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { placePieces } from '../../rules/pieces.ts';
import { handOf } from '../../rules/queries.ts';
import { together } from '../choices.ts';
import { BURROW, drawCount, recruitCount } from './board.ts';
import { revealedBy, revealedZone } from './state.ts';

/** Law 12.4. */
export const birdsong: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    c.pop();
    placePieces(c, seat, 'warrior', BURROW, recruitCount(c, seat));
  },
};

/** Law 12.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      const revealed = [...revealedBy(c, seat)];
      const isBird = (card: string) => getCard(card).suit === 'bird';
      for (const card of revealed.filter(isBird)) discard(c, seat, card, revealedZone(seat));
      for (const card of revealed.filter((x) => !isBird(x)))
        c.emit({ type: 'cardMoved', card, from: revealedZone(seat), to: { zone: 'hand', seat } });
      return c.goto('craft');
    }
    const { options, unavailable } = together([craftOptions(c, seat), sharedActions(c, seat)]);
    // Only an empty hand may skip the question. Anything else would tell the others.
    if (f.step === 'draw' || (handOf(c, seat).length === 0 && options.length === 0)) {
      c.pop();
      return drawAndDiscard(c, seat, drawCount(c, seat), '12.6.3');
    }
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '12.6.2',
      prompt: 'Craft with your citadels and markets, or end your turn.',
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
