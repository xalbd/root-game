import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf } from '../../rules/queries.ts';
import { refusedMoves } from '../../rules/refusals.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { ACTIONS } from './board.ts';
import { plotOptions, refusedPlots, takePlot, takeTrick, trickOptions } from './plots.ts';
import { countUp } from './state.ts';

type Day = { left: number };

/** Law 13.6.2. */
export const drawCount = (g: Game, seat: Seat): number => 1 + countUp(g, seat, 'extortion');

export function actionsLeft(g: Game, seat: Seat): number | null {
  if (g.s.turn.seat !== seat || g.s.turn.phase !== 'daylight') return null;
  const day = g.s.stack.find((f) => f.kind === 'corvid.daylight')?.data as Day | null | undefined;
  return day?.left ?? ACTIONS;
}

/** Law 13.5.1 to 13.5.4. */
const actions = (g: Game, seat: Seat): Choices =>
  together([
    orElse(moveOptions(g, seat), () => unavailable('move', 'None of your warriors can move.', '4.2')),
    plotOptions(g, seat),
    orElse(battleOptions(g, seat), () =>
      unavailable('battle', 'None of your warriors share a clearing with an enemy.', '4.3'),
    ),
    trickOptions(g, seat),
  ]);
const refused = (g: Game, seat: Seat) => [...refusedMoves(g, seat), ...refusedPlots(g, seat)];

function act(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  switch (o.action) {
    case 'plot':
      return takePlot(c, seat, o);
    case 'trick':
      return takeTrick(c, seat, o);
    case 'move':
      return takeMove(c, seat, o, param);
    default:
      return takeBattle(c, seat, o);
  }
}

/** Law 13.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { left } = (f.data as Day | null) ?? { left: ACTIONS };
    if (f.step === 'start') return c.goto('act', { left } satisfies Day);
    const none: Choices = { options: [], unavailable: [] };
    const { options, unavailable: missing } = together([
      left > 0 ? actions(c, seat) : none,
      sharedActions(c, seat),
    ]);
    // Anything else would tell the others about dominance cards.
    if (options.length === 0 && handOf(c, seat).length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '13.5',
      prompt: left > 0 ? `Choose an action (${left} left), or go on.` : 'You have no actions left.',
      options: [...options, { id: 'end', action: 'end', label: 'Go to Evening' }],
      unavailable: missing,
      refused: left > 0 ? refused(c, seat) : [],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    c.goto('act', { left: (f.data as Day).left - 1 } satisfies Day);
    act(c, seat, o, param);
  },
};

/** Law 13.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const draw = drawCount(c, seat);
    const finish = (n: number) => {
      c.pop();
      drawAndDiscard(c, seat, n, '13.6.2');
    };
    if (f.step === 'exerted') return finish(0);
    const own = actions(c, seat);
    const shared = sharedActions(c, seat);
    if (f.step === 'draw' || own.options.length + shared.options.length === 0) return finish(draw);
    const cards = draw === 1 ? 'a card' : `${draw} cards`;
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '13.6.1',
      prompt: `Draw ${cards}, or take one more action instead.`,
      options: [
        ...own.options.map((o) => ({ ...o, consequences: [`You draw no cards this turn.`] })),
        ...shared.options,
        { id: 'end', action: 'end', label: `Draw ${cards}` },
      ],
      unavailable: [...own.unavailable, ...shared.unavailable],
      refused: refused(c, seat),
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.goto('draw');
    c.goto('exerted');
    c.emit({ type: 'named', seat, name: 'Exert' });
    act(c, seat, o, param);
  },
};
