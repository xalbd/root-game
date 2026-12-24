import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, inSupply, warriorsAt } from '../../rules/queries.ts';
import { refusedMoves } from '../../rules/refusals.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { basesOf, drawCount, isSympathetic, nextSympathy } from './board.ts';
import { placeSympathy } from './sympathy.ts';

/** Officers can be lost on the way, so count what was done and not what is left (Law 8.6.1). */
const leftAfter = (g: Game, seat: Seat, done: number) => Math.max(0, seatOf(g, seat).boxed - done);

/** Law 8.6. The frame's data is the number of operations taken. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', 0);
    if (f.step === 'over') return c.pop();
    const left = leftAfter(c, seat, f.data as number);
    if (left === 0) return finish(c, seat);
    const { options, unavailable: missing } = together([operations(c, seat), sharedActions(c, seat)]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '8.6.1',
      prompt: `Choose a military operation (${left} left).`,
      options: [...options, { id: 'end', action: 'end', label: 'End turn' }],
      unavailable: missing,
      refused: refusedMoves(c, seat),
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return finish(c, seat);
    c.goto('act', (f.data as number) + 1);
    takeOperation(c, seat, o, param);
  },
};

/** Law 8.6.2. */
function finish(c: Ctx, seat: Seat) {
  c.goto('over');
  drawAndDiscard(c, seat, drawCount(c, seat), '8.6.2');
}

/** For everyone to see, or null outside the seat's own Evening. */
export function operationsLeft(g: Game, seat: Seat): number | null {
  const { turn, stack, winners } = g.s;
  if (turn.seat !== seat || turn.phase !== 'evening' || winners.length > 0) return null;
  const f = stack.find((x) => x.kind === 'alliance.evening');
  if (f?.step === 'over') return 0;
  // Effects at the start of Evening come before the frame has begun.
  return leftAfter(g, seat, f?.step === 'act' ? (f.data as number) : 0);
}

function takeOperation(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  if (o.action === 'move') return takeMove(c, seat, o, param);
  if (o.action === 'battle') return takeBattle(c, seat, o);
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  const at = o.to.clearing;
  if (o.action === 'recruit') placePieces(c, seat, 'warrior', at);
  else if (o.action === 'organize') {
    c.emit({ type: 'named', seat, name: 'Organize' });
    c.push('alliance.organize', 'place', { seat, at });
    payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
  } else throw new Error(`unknown action ${o.id}`);
}

/** Law 8.6.1.4, once the warrior is paid and all that follows from it is done. */
export const organize: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as { seat: Seat; at: ClearingId };
    c.pop();
    placeSympathy(c, seat, at, 'organizing');
  },
};

function operations(g: Game, seat: Seat): Choices {
  const present = clearingsOf(g).filter((at) => warriorsAt(g, at, seat) > 0);
  const nobody = 'You have no warriors on the map.';
  return together([
    orElse(moveOptions(g, seat), () =>
      unavailable(
        'move',
        present.length > 0 ? 'You must rule the clearing you leave or the one you enter.' : nobody,
        '4.2.1',
      ),
    ),
    orElse(battleOptions(g, seat), () =>
      unavailable(
        'battle',
        present.length > 0 ? 'None of your warriors share a clearing with an enemy.' : nobody,
        '4.3',
      ),
    ),
    recruitChoices(g, seat),
    organizeChoices(g, seat, present),
  ]);
}

/** Law 8.6.1.3. */
function recruitChoices(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('recruit', reason, '8.6.1.3');
  if (basesOf(g, seat).length === 0) return no('You have no base on the map.');
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const options = basesOf(g, seat)
    .filter((at) => canPlace(g, seat, 'warrior', at))
    .map(
      (at): Option => ({
        id: `recruit:${at}`,
        action: 'recruit',
        label: 'Recruit a warrior',
        subject: { type: 'warrior', seat },
        from: { at: 'supply', seat },
        to: inClearing(at),
      }),
    );
  return orElse(options, () => no('You cannot place warriors at your bases.'));
}

/** Law 8.6.1.4. Warriors can stand at an enemy's keep, but no token can be placed there (6.2.2). */
function organizeChoices(g: Game, seat: Seat, present: ClearingId[]): Choices {
  const no = (reason: string) => unavailable('organize', reason, '8.6.1.4');
  if (!nextSympathy(g, seat)) return no('All your sympathy tokens are on the map.');
  const options = present
    .filter((at) => !isSympathetic(g, seat, at) && canPlace(g, seat, 'sympathy', at))
    .map(
      (at): Option => ({
        id: `organize:${at}`,
        action: 'organize',
        label: 'Organize: replace a warrior with sympathy',
        subject: { type: 'piece', seat, kind: 'token', name: 'sympathy' },
        from: { at: 'supply', seat },
        to: inClearing(at),
      }),
    );
  return orElse(options, () => no('You have no warriors in a clearing without sympathy.'));
}
