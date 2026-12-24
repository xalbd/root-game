import type { Option, Refused } from '../../core/decisions.ts';
import type { FrameHandler, Game, Hooks } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, ruleAfter, takeBattle, takeMove } from '../../rules/actions.ts';
import { inClearing, movePieces } from '../../rules/pieces.ts';
import { adjacentTo, clearingsFor, followersAt, mayMove, warriorsAt } from '../../rules/queries.ts';
import { because, refusedMoves } from '../../rules/refusals.ts';
import { WARLORD } from './board.ts';
import { hasMood, warlordAt } from './state.ts';

const LAW = '14.5.3';

/** With the warlord, and any number of warriors along with them. */
export function warlordMoves(g: Game, seat: Seat): Option[] {
  const from = warlordAt(g, seat);
  if (from === null) return [];
  const followers = followersAt(g, from, seat);
  return adjacentTo(g, from, seat)
    .filter((to) => mayMove(g, seat, from, to))
    .map((to): Option => {
      const { rule } = ruleAfter(g, seat, from, to);
      return {
        id: `move:${from}:${to}:${WARLORD}`,
        action: 'move',
        label: 'Move the warlord',
        subject: { type: 'piece', seat, kind: 'warrior', name: WARLORD },
        from: inClearing(from),
        to: inClearing(to),
        ...(followers > 0 && { param: { type: 'count', min: 0, max: followers } }),
        // The number is that of the others.
        ...(rule && { rule: rule.map((r) => ({ ...r, from: r.from - 1 })) }),
      };
    });
}

/** A move with or without the warlord. They are asked for separately, because the number is that of the others. */
export const ownMoves: NonNullable<Hooks['ownMoves']> = {
  options(g, { seat }, from) {
    const isOpen = (at: ClearingId) => warriorsAt(g, at, seat) > 0 && (!from || from(at));
    const warlord = warlordAt(g, seat);
    const others = clearingsFor(g, seat)
      .filter((at) => isOpen(at) && followersAt(g, at, seat) > 0)
      .flatMap((origin) =>
        adjacentTo(g, origin, seat)
          .filter((to) => mayMove(g, seat, origin, to))
          .map((to): Option => {
            const max = followersAt(g, origin, seat);
            const rule = ruleAfter(g, seat, origin, to).rule?.filter((r) => r.from <= max) ?? [];
            return {
              id: `move:${origin}:${to}`,
              action: 'move',
              label: 'Move',
              subject: { type: 'warrior', seat },
              from: inClearing(origin),
              to: inClearing(to),
              param: { type: 'count', min: 1, max },
              ...(rule.length > 0 && { rule }),
            };
          }),
      );
    return [...others, ...(warlord !== null && isOpen(warlord) ? warlordMoves(g, seat) : [])];
  },
  take(c, { seat }, o, param) {
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    const isLed = o.subject?.type === 'piece';
    movePieces(c, {
      actor: seat,
      from: o.from,
      to: o.to,
      pieces: [
        { seat, kind: 'warrior', count: Number(param ?? 0) },
        { seat, kind: 'warrior', name: WARLORD, count: isLed ? 1 : 0 },
      ],
    });
  },
};

export const warlordBattles = (g: Game, seat: Seat): Option[] =>
  battleOptions(g, seat, (at) => at === warlordAt(g, seat));
export const refusedAdvances = (g: Game, seat: Seat): Refused[] =>
  refusedMoves(g, seat, (at) =>
    at === warlordAt(g, seat) ? null : because('This move is led by your warlord.', LAW),
  );

/** Law 14.5.3 after the warlord has moved: a battle, and with the Relentless mood one more thing (14.7.5). */
export const advance: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const isMore = f.step === 'more';
    const options = [...(isMore ? warlordMoves(c, seat) : []), ...warlordBattles(c, seat)];
    if (f.step === 'done' || options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'hundreds.advance',
      lawRef: isMore ? '14.7.5' : LAW,
      prompt: isMore
        ? 'Relentless: move with your warlord once more, or battle again?'
        : 'Battle where your warlord is now?',
      options: [...options, { id: 'stop', action: 'stop', label: isMore ? 'Neither' : 'No battle' }],
      unavailable: [],
      ...(isMore && { refused: refusedAdvances(c, seat) }),
    });
  },
  answer(c, f, { seat }, o, param: Json | undefined) {
    if (o.action === 'stop') return c.pop();
    c.goto(f.step === 'battle' && hasMood(c, seat, 'relentless') ? 'more' : 'done');
    if (o.action === 'move') takeMove(c, seat, o, param);
    else takeBattle(c, seat, o);
  },
};
