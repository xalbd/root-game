import type { Option } from '../core/decisions.ts';
import type { Battle, Ctx } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { own, ownOptions, type Usable } from './abilities.ts';
import { sourcesOf } from './hooks.ts';

type When = 'beforeRoll' | 'afterRoll';
const DONE: Option = { id: 'done', action: 'done', label: 'Continue' };
const DEFER: Option = { id: 'defer', action: 'defer', label: 'Let the defender go first' };

function usable(c: Ctx, b: Battle, seat: Seat, when: When): Usable[] {
  if (b.passed.includes(seat)) return [];
  return sourcesOf(c, seat).flatMap(({ hooks, self }) => {
    const action = hooks.battleAction;
    if (action?.when !== when) return [];
    const u = own(self, action.options(c, self, b));
    return u.options.length > 0 && !b.used.includes(u.key) ? [u] : [];
  });
}

/**
 * Law 4.3.2 and 4.3.4. If both sides have something to use, the attacker chooses who goes first. Returns whether
 * somebody was asked. What can be used lies open in the play area, so being asked tells nothing.
 */
export function askForBattleAction(c: Ctx, b: Battle, when: When): boolean {
  const attacker = usable(c, b, b.attacker, when);
  const defender = usable(c, b, b.defender, when);
  if (attacker.length + defender.length === 0) {
    b.passed = [];
    b.deferred = false;
    return false;
  }
  const both = attacker.length > 0 && defender.length > 0;
  const defenderNext = attacker.length === 0 || (both && b.deferred);
  const [seat, abilities] = defenderNext ? [b.defender, defender] : [b.attacker, attacker];
  c.ask({
    seat,
    kind: 'battle.effect',
    lawRef: when === 'beforeRoll' ? '4.3.2' : '4.3.4',
    prompt: when === 'beforeRoll' ? 'Use an effect before the roll?' : 'Use an effect after the roll?',
    options: [...abilities.flatMap(ownOptions), ...(both && !defenderNext ? [DEFER] : []), DONE],
    unavailable: [],
  });
  return true;
}

export function answerBattleAction(c: Ctx, b: Battle, seat: Seat, o: Option) {
  if (o.action === 'done') {
    b.passed.push(seat);
    return;
  }
  if (o.action === 'defer') {
    b.deferred = true;
    return;
  }
  for (const { hooks, self } of sourcesOf(c, seat)) {
    const action = hooks.battleAction;
    if (!action) continue;
    const u = own(self, action.options(c, self, b));
    const chosen = u.options[ownOptions(u).findIndex((x) => x.id === o.id)];
    if (!chosen) continue;
    b.used.push(u.key);
    c.emit({ type: 'abilityUsed', seat, key: u.key, card: self.card });
    return action.use(c, self, b, chosen);
  }
  throw new Error(`no such effect: ${o.id}`);
}
