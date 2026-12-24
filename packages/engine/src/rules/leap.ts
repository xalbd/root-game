import type { Option } from '../core/decisions.ts';
import { type Ctx, clearingAt, type FrameHandler, type Game } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { moveOptions, takeMove } from './actions.ts';
import { LEAP, sameSuit } from './queries.ts';

/** Moves from a clearing to any clearing of the same suit, ignoring rule and paths. Needs the frame on the stack. */
const leaps = (g: Game, seat: Seat): Option[] =>
  moveOptions(g, seat).filter((o) => {
    const from = o.from && 'clearing' in o.from ? clearingAt(o.from) : null;
    const to = o.to && 'clearing' in o.to ? clearingAt(o.to) : null;
    return from !== null && to !== null && !o.ferry && sameSuit(g, from).includes(to);
  });

export const mayLeap = (g: Game, seat: Seat): boolean => {
  const stack = [...g.s.stack, { id: -1, kind: LEAP, step: 'ask', data: { seat } }];
  return leaps({ rules: g.rules, s: { ...g.s, stack } }, seat).length > 0;
};
export const pushLeap = (c: Ctx, seat: Seat, name: string) => c.push(LEAP, 'ask', { seat, name });

export const leap: FrameHandler = {
  enter(c, f) {
    const { seat, name } = f.data as { seat: Seat; name: string };
    const options = f.step === 'ask' ? leaps(c, seat) : [];
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: LEAP,
      lawRef: '4.2',
      prompt: `${name}: move to any clearing of the same suit.`,
      options,
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o, param) {
    c.goto('over');
    takeMove(c, seat, o, param);
  },
};
