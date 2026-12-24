import type { Option } from '../../core/decisions.ts';
import { isHireling } from '../../core/hirelings.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { drawCards } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing } from '../../rules/pieces.ts';
import { handOf, mayChange, rulerOf } from '../../rules/queries.ts';
import { type Choices, together, unavailable } from '../choices.ts';
import { crafters, MILITANT, militantOf } from './board.ts';
import { atMilitant, enclave, turnOver } from './enclaves.ts';

const LAW = { craft: '16.4.1', choose: '16.4.2', rally: '16.4.2.1', reconcile: '16.4.2.2' };

/** Law 16.4. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step !== 'start') return rallyOrReconcile(c, seat, f.step === 'reconcile');
    const canCraft = handOf(c, seat).length > 0 && crafters(c, seat).length > 0;
    const shared = sharedActions(c, seat);
    if (!canCraft && shared.options.length === 0) return c.goto('choose');
    const craft = canCraft ? craftOptions(c, seat) : NOTHING;
    const { options, unavailable: missing } = together([craft, shared]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: LAW.craft,
      prompt:
        craft.options.length > 0
          ? 'Craft with your enclaves, or go on.'
          : "You can't craft anything now. Go on whenever you like.",
      options: [
        ...options,
        {
          id: 'end',
          action: 'end',
          label: militantOf(c, seat).length > 0 ? 'Go on to rally or reconcile' : 'Go to Daylight',
        },
      ],
      unavailable: missing,
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'craft') return craftCard(c, seat, o);
    if (o.action === 'rally') {
      c.pop();
      c.emit({ type: 'named', seat, name: 'Rally' });
      return atMilitant(c, seat, LAW.rally);
    }
    if (o.action === 'reconcile' && o.to?.at === 'clearing') {
      const at = o.to.clearing;
      if (f.step !== 'reconcile') c.emit({ type: 'named', seat, name: 'Reconcile' });
      c.goto('reconcile');
      turnOver(c, seat, at);
      const ruler = playerRuling(c, at);
      if (ruler !== null) drawCards(c, ruler);
      return;
    }
    return f.step === 'start' ? c.goto('choose') : c.pop();
  },
};
const NOTHING: Choices = { options: [], unavailable: [] };

/** Law 16.4.2. Reconciling is one enclave at a time, since each draws a card for its ruler. */
function rallyOrReconcile(c: Ctx, seat: Seat, hasReconciled: boolean) {
  const all = militantOf(c, seat);
  if (all.length === 0) return c.pop();
  const places = all.filter((at) => mayChange(c, seat, at));
  if (hasReconciled && places.length === 0) return c.pop();
  const shared = sharedActions(c, seat);
  const rally: Option = {
    id: 'rally',
    action: 'rally',
    label: `Rally: a warrior at ${all.length === 1 ? 'your Militant enclave' : `each of your ${all.length} Militant enclaves`}`,
    subject: { type: 'warrior', seat },
    from: { at: 'supply', seat },
  };
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: LAW.choose,
    prompt: hasReconciled
      ? 'Reconcile more enclaves, or go on.'
      : 'Rally for a warrior at each Militant enclave, or reconcile any of them to turn them Peaceful.',
    options: [
      ...(hasReconciled ? [] : [rally]),
      ...places.map((at) => reconciling(c, seat, at)),
      ...shared.options,
      {
        id: 'end',
        action: 'end',
        label: hasReconciled ? 'Go to Daylight' : 'Reconcile none, and go to Daylight',
      },
    ],
    unavailable: [
      ...(places.length === 0
        ? unavailable('reconcile', 'Somebody stops you from turning your enclaves over.', LAW.reconcile)
            .unavailable
        : []),
      ...shared.unavailable,
    ],
  });
}
/** Law 16.4.2.2: a hireling that nobody controls is no player (22.3.1). */
function playerRuling(c: Ctx, at: ClearingId): Seat | null {
  const ruler = rulerOf(c, at);
  return ruler !== null && isHireling(c.s, ruler) ? null : ruler;
}
function reconciling(c: Ctx, seat: Seat, at: ClearingId): Option {
  const ruler = playerRuling(c, at);
  return {
    id: `reconcile:${at}`,
    action: 'reconcile',
    label: 'Reconcile',
    subject: enclave(seat, MILITANT),
    to: inClearing(at),
    ...(ruler !== null && {
      consequences: [
        ruler === seat ? 'You rule there, so you draw a card.' : 'An enemy rules there and draws a card.',
      ],
    }),
  };
}
