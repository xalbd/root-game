import type { Ctx, FrameHandler, Removal, Trigger } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { discardAtRandom } from '../../rules/cards.ts';
import { MINISTERS, type Minister, RANKS } from './board.ts';
import { type Own, ownOf, rankOf } from './state.ts';

/** Law 12.2.3: once, however many buildings go at the same moment. */
export function failures(seat: Seat, { pieces }: Removal): Trigger[] {
  if (!pieces.some((p) => p.seat === seat && p.kind === 'building')) return [];
  return [
    {
      because: seat,
      kind: 'duchy.failure',
      step: 'minister',
      data: { seat },
      label: 'The Price of Failure (the Duchy loses a minister and a card)',
    },
  ];
}

/** Those of the highest rank, one of whom goes next. */
export function mostSenior({ swayed }: Own): Minister[] {
  const rank = RANKS.findLast((x) => swayed.some((minister) => rankOf(minister) === x));
  return swayed.filter((minister) => rankOf(minister) === rank);
}

export const failure: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'discard') {
      c.pop();
      return void discardAtRandom(c, seat);
    }
    const senior = mostSenior(ownOf(c, seat));
    if (senior.length <= 1) {
      c.emit({ type: 'named', seat, name: 'The Price of Failure' });
      return lose(c, seat, senior[0]);
    }
    c.ask({
      seat,
      kind: 'duchy.failure',
      lawRef: '12.2.3',
      prompt: 'You lost a building. Choose which minister leaves you, and takes their crown out of the game.',
      options: senior.map((minister) => ({
        id: `lose:${minister}`,
        action: 'lose',
        label: MINISTERS[minister].name,
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.emit({ type: 'named', seat, name: 'The Price of Failure' });
    lose(c, seat, o.id.replace('lose:', '') as Minister);
  },
};

function lose(c: Ctx, seat: Seat, minister: Minister | undefined) {
  if (minister) c.emit({ type: 'faction', seat, event: { type: 'ministerLost', minister } });
  c.goto('discard');
}
