import type { Ctx, FrameHandler, Removal, Trigger } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { isPost } from './board.ts';
import { boxOf, choiceOf, chosenPurse, FUNDS, fundsOf, keep, onlyWay, type Purse } from './funds.ts';

type Loss = { seat: Seat; posts: number };

/** Law 11.2.5.1. */
export function disruptions(seat: Seat, { pieces }: Removal): Trigger[] {
  const posts = pieces.filter((p) => p.seat === seat && isPost(p.name)).reduce((n, p) => n + p.count, 0);
  if (posts === 0) return [];
  return [
    {
      because: seat,
      kind: 'riverfolk.disruption',
      step: 'next',
      data: { seat, posts } satisfies Loss,
      label: 'Trade Disruption (the Riverfolk lose half of their funds)',
    },
  ];
}

/** Half of the funds, rounded up, for one post after another. */
export const disruption: FrameHandler = {
  enter(c, f) {
    const { seat, posts } = f.data as Loss;
    const lost = Math.ceil(fundsOf(c, seat) / 2);
    if (posts === 0 || lost === 0) return c.pop();
    const funds = boxOf(c, seat, FUNDS);
    const only = onlyWay(funds, lost);
    if (only) return lose(c, f.data as Loss, only);
    c.ask({
      seat,
      kind: 'riverfolk.disruption',
      lawRef: '11.2.5.1',
      prompt: `A trade post was removed. Choose ${lost === 1 ? 'the fund' : `the ${lost} funds`} you lose. They go back to their owners.`,
      options: [{ id: 'lose', action: 'loseFunds', label: 'Lose them', param: choiceOf(funds, lost) }],
      unavailable: [],
    });
  },
  answer(c, f, _d, _o, param) {
    lose(c, f.data as Loss, chosenPurse(param));
  },
};

function lose(c: Ctx, { seat, posts }: Loss, purse: Purse) {
  c.goto('next', { seat, posts: posts - 1 } satisfies Loss);
  c.emit({ type: 'named', seat, name: 'Trade Disruption' });
  keep(c, seat, purse, FUNDS, null);
}
