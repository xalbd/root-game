import type { Option } from '../core/decisions.ts';
import type { Battle, Ctx } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { own, ownOptions, type Usable } from './abilities.ts';
import { battleActionsOf, enlistable, maxRolled } from './inBattle.ts';

type When = 'beforeRoll' | 'afterRoll';
const DONE: Option = { id: 'done', action: 'done', label: 'Continue' };
const DEFER: Option = { id: 'defer', action: 'defer', label: 'Let the defender go first' };

/** Law 26.5.2. */
const helpers = (c: Ctx, b: Battle, seat: Seat): Option[] =>
  seat === b.defender
    ? enlistable(c, b).map(({ seat: target, label, count }) => {
        const most = maxRolled(c, { ...b, enlisted: { seat: target, count } }, 'defender');
        const helps = most > maxRolled(c, b, 'defender');
        return {
          id: `enlist:${target}`,
          action: 'enlist',
          label,
          target,
          note: helps
            ? `they score 1 point, you roll up to ${most}`
            : 'they score 1 point, you roll no more hits',
        };
      })
    : [];

function optionsFor(c: Ctx, b: Battle, seat: Seat, when: When): Option[] {
  if (b.passed.includes(seat)) return [];
  return [
    ...usable(c, b, seat, when).flatMap(ownOptions),
    ...(when === 'beforeRoll' ? helpers(c, b, seat) : []),
  ];
}
function usable(c: Ctx, b: Battle, seat: Seat, when: When): Usable[] {
  return battleActionsOf(c, b, seat).flatMap(({ action, self }) => {
    if (action.when !== when) return [];
    const u = own(self, action.options(c, self, b));
    return u.options.length > 0 && !b.used.includes(u.key) ? [u] : [];
  });
}

/**
 * Law 4.3.2 and 4.3.4. If both sides have something to use, the attacker chooses who goes first. Returns whether
 * somebody was asked. What can be used lies open in the play area, so being asked tells nothing.
 */
export function askForBattleAction(c: Ctx, b: Battle, when: When): boolean {
  const attacker = optionsFor(c, b, b.attacker, when);
  const defender = optionsFor(c, b, b.defender, when);
  if (attacker.length + defender.length === 0) {
    b.passed = [];
    b.deferred = false;
    return false;
  }
  const both = attacker.length > 0 && defender.length > 0;
  const defenderNext = attacker.length === 0 || (both && b.deferred);
  const [seat, options] = defenderNext ? [b.defender, defender] : [b.attacker, attacker];
  c.ask({
    seat,
    kind: 'battle.effect',
    lawRef: when === 'beforeRoll' ? '4.3.2' : '4.3.4',
    prompt: when === 'beforeRoll' ? 'Use an effect before the roll?' : 'Use an effect after the roll?',
    options: [...options, ...(both && !defenderNext ? [DEFER] : []), DONE],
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
  const helper = o.action === 'enlist' && enlistable(c, b).find((x) => x.seat === o.target);
  if (helper) {
    b.enlisted = { seat: helper.seat, count: helper.count };
    return helper.enlist(c, helper.self);
  }
  for (const { action, self } of battleActionsOf(c, b, seat)) {
    const u = own(self, action.options(c, self, b));
    const chosen = u.options[ownOptions(u).findIndex((x) => x.id === o.id)];
    if (!chosen) continue;
    if (!action.repeats) b.used.push(u.key);
    c.emit({ type: 'abilityUsed', seat, key: u.key, card: self.card });
    return action.use(c, self, b, chosen);
  }
  throw new Error(`no such effect: ${o.id}`);
}
