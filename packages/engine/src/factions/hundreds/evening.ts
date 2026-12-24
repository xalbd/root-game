import type { FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { clearingsOf, doesRule, handOf, piecesAt } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { together } from '../choices.ts';
import { oppressionPoints } from './board.ts';
import { inciteOptions, refusedIncites, takeIncite } from './mobs.ts';
import { enemyPieces, hasMood, warlordAt } from './state.ts';

/** Law 14.6.2, with the FAQ: ruled, with a piece of their own and none of an enemy. */
export const oppressed = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter(
    (at) => doesRule(g, seat, at) && piecesAt(g, at, seat).length > 0 && enemyPieces(g, seat, at) === 0,
  );

const CROWD = 3;
/** Law 14.6.3 and 14.7.6. */
export function drawCount(g: Game, seat: Seat): number {
  if (!hasMood(g, seat, 'rowdy')) return 1;
  const at = warlordAt(g, seat);
  return at !== null && enemyPieces(g, seat, at) >= CROWD ? 3 : 2;
}

/** Law 14.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const places = oppressed(c, seat).length;
    const points = oppressionPoints(places);
    const draw = drawCount(c, seat);
    if (f.step === 'draw') {
      c.pop();
      return drawAndDiscard(c, seat, draw, '14.6.3');
    }
    const shared = sharedActions(c, seat);
    if (f.step === 'oppress' || (handOf(c, seat).length === 0 && shared.options.length === 0)) {
      c.goto('draw');
      const clearings = places === 1 ? 'a clearing' : `${places} clearings`;
      return score(c, [{ seat, points, reason: `oppressing ${clearings}` }]);
    }
    const { options, unavailable } = together([inciteOptions(c, seat), shared]);
    const cards = draw === 1 ? 'a card' : `${draw} cards`;
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '14.6.1',
      prompt: `Incite mobs, or go on to oppress and draw ${cards}.`,
      options: [...options, { id: 'end', action: 'end', label: 'End turn', ...(points > 0 && { points }) }],
      unavailable,
      refused: refusedIncites(c, seat),
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.goto('oppress');
    takeIncite(c, seat, o);
  },
};
