import type { Option } from '../core/decisions.ts';
import type { Battle, Ctx, Self } from '../core/module.ts';
import type { Json, Seat } from '../core/types.ts';
import { own, ownOptions, type Usable } from './abilities.ts';
import { isAutomaton, seatOf } from './hooks.ts';
import { battleActionsOf, enlistable, maxRolled } from './inBattle.ts';
import { piecesAt } from './queries.ts';

type Usage = Usable & { isMust: boolean };
type When = 'beforeRoll' | 'afterRoll';
const DONE: Option = { id: 'done', action: 'done', label: 'Continue' };
const DEFER: Option = { id: 'defer', action: 'defer', label: 'Let the defender go first' };

/** Law 26.5.2. */
const helpers = (c: Ctx, b: Battle, seat: Seat): Option[] =>
  seat === b.defender
    ? enlistable(c, b)
        .filter((x) => !isAutomaton(c, seat) || isWorthIt(c, b, x.seat))
        .map(({ seat: target, label, count }) => {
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

/** Law of Rootbotics 7.7.6: when a bot enlists somebody. */
function isWorthIt(c: Ctx, b: Battle, helper: Seat): boolean {
  const most = maxRolled(c, b, 'defender');
  const enemies = piecesAt(c, b.at, b.attacker).reduce((n, p) => n + p.count, 0);
  return most < 3 && most < enemies && seatOf(c, b.defender).score > seatOf(c, helper).score;
}

type Choices = { options: Option[]; isMust: boolean; none?: string };
function choicesFor(c: Ctx, b: Battle, seat: Seat, when: When): Choices {
  if (b.passed.includes(seat)) return { options: [], isMust: false };
  const own = usable(c, b, seat, when);
  const none = battleActionsOf(c, b, seat).flatMap(({ action, self }) =>
    action.when === when && !b.used.includes(ownKey(self)) ? (action.askedAnyway?.(c, self, b) ?? []) : [],
  );
  return {
    options: [...own.flatMap(ownOptions), ...(when === 'beforeRoll' ? helpers(c, b, seat) : [])],
    // A bot does what it can.
    isMust: own.some((u) => u.isMust) || isAutomaton(c, seat),
    ...(none[0] && { none: none[0] }),
  };
}
const ownKey = (self: Self) => own(self, []).key;
const isAsked = ({ options, none }: Choices) => options.length > 0 || none !== undefined;
function usable(c: Ctx, b: Battle, seat: Seat, when: When): Usage[] {
  return battleActionsOf(c, b, seat).flatMap(({ action, self }) => {
    if (action.when !== when) return [];
    const u = own(self, action.options(c, self, b));
    return u.options.length > 0 && !b.used.includes(u.key) ? [{ ...u, isMust: !!action.must }] : [];
  });
}

/**
 * Law 4.3.2 and 4.3.4. If both sides have something to use, the attacker chooses who goes first. Returns whether
 * somebody was asked. What can be used lies open in the play area, so being asked tells nothing.
 */
export function askForBattleAction(c: Ctx, b: Battle, when: When): boolean {
  const attacker = choicesFor(c, b, b.attacker, when);
  const defender = choicesFor(c, b, b.defender, when);
  const [first, second] = [isAsked(attacker), isAsked(defender)];
  if (!first && !second) {
    b.passed = [];
    b.deferred = false;
    return false;
  }
  const both = first && second;
  const defenderNext = !first || (both && b.deferred);
  const [seat, { options, isMust, none }] = defenderNext ? [b.defender, defender] : [b.attacker, attacker];
  c.ask({
    seat,
    kind: 'battle.effect',
    lawRef: when === 'beforeRoll' ? '4.3.2' : '4.3.4',
    prompt: isMust
      ? `Your card has to be used ${when === 'beforeRoll' ? 'before' : 'after'} the roll.`
      : `Use an effect ${when === 'beforeRoll' ? 'before' : 'after'} the roll?`,
    options: [...options, ...(both && !defenderNext ? [DEFER] : []), ...(isMust ? [] : [DONE])],
    unavailable: none ? [{ action: 'use', reason: none, lawRef: '4.3.2' }] : [],
  });
  return true;
}

export function answerBattleAction(c: Ctx, b: Battle, seat: Seat, o: Option, param?: Json) {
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
    return action.use(c, self, b, chosen, param);
  }
  throw new Error(`no such effect: ${o.id}`);
}
