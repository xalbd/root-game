import type { Option, Unavailable } from '../../core/decisions.ts';
import type { FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import type { TurnAction } from './action.ts';
import { battle, explore, move, repair, strike } from './actions.ts';
import { aid } from './aid.ts';
import { CHARACTERS } from './board.ts';
import { costOf, pay, readyItems } from './items.ts';
import { quest } from './quests.ts';
import { SPECIAL } from './special.ts';
import { characterOf, clearingOf } from './state.ts';

/** By the `action` of their options. */
function actionsOf(g: Game, seat: Seat): Record<string, TurnAction> {
  const character = characterOf(g, seat);
  const special = character && CHARACTERS[character].action;
  const common = { move, battle, explore, aid, quest, strike, repair };
  return special ? { ...common, [special]: SPECIAL[special] } : common;
}

/** Law 9.5: as many actions as there are items for, in any order. */
export const daylight: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const own = Object.entries(actionsOf(c, seat)).map(([name, action]) => choices(c, seat, name, action));
    const parts = [...own, crafting(c, seat), sharedActions(c, seat)];
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '9.5',
      prompt: 'Exhaust items (turn them face down) to act, or end your turn.',
      options: [...parts.flatMap((p) => p.options), { id: 'end', action: 'end', label: 'End turn' }],
      unavailable: parts.flatMap((p) => p.unavailable),
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    if (o.action === 'craft') return craftCard(c, seat, o);
    const action = actionsOf(c, seat)[o.action];
    if (!action) throw new Error(`unknown action ${o.id}`);
    if (action.pays) pay(c, seat, action.pays);
    action.take(c, seat, o, param);
  },
};

type Choices = { options: Option[]; unavailable: Unavailable[] };

const IN_FOREST = "You're in a forest. Move into a clearing first.";

function choices(g: Game, seat: Seat, name: string, action: TurnAction): Choices {
  const no = (reason: string): Choices => ({
    options: [],
    unavailable: [{ action: name, reason, lawRef: action.law }],
  });
  if (!action.anywhere && clearingOf(g, seat) === null) return no(IN_FOREST);
  if (action.pays && readyItems(g, seat, action.pays).length === 0) {
    return no(`You have no face-up, undamaged ${action.pays} to exhaust.`);
  }
  const { pays, uses } = action;
  const options = action.options(g, seat).map((o) => {
    if (!pays) return o;
    return { ...o, costs: costOf(seat, readyItems(g, seat, pays).slice(0, uses?.(g, seat, o) ?? 1)) };
  });
  return options.length > 0 ? { options, unavailable: [] } : no(action.otherwise(g, seat));
}

/** Law 9.5.8. */
function crafting(g: Game, seat: Seat): Choices {
  const crafts = craftOptions(g, seat);
  const lawRef = '9.5.8';
  if (clearingOf(g, seat) === null) {
    return { options: [], unavailable: [{ action: 'craft', reason: IN_FOREST, lawRef }] };
  }
  if (crafts.options.length > 0 || readyItems(g, seat, 'hammer').length > 0) return crafts;
  const reason = 'You have no face-up, undamaged hammer to exhaust.';
  return { options: [], unavailable: [{ action: 'craft', reason, lawRef }] };
}
