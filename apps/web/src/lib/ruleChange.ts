import type { Option, RuleChange, Seat } from '@root/engine';
import type { Names } from './names.ts';

const byClearing = ({ rule = [] }: Option) => [...Map.groupBy(rule, (r) => r.at).values()];
const says = ({ at, ruler }: RuleChange, you: Seat, names: Names) => {
  const [who, verb] =
    ruler === null ? ['nobody', 'rules'] : ruler === you ? ['you', 'rule'] : [names.seat(ruler), 'rules'];
  return `${who} ${verb} ${names.shortClearing(at)}`;
};

/** Who will rule where after moving this many, if that changes: "Then nobody rules Fox 1, and you rule Fox 6." */
export function ruleAfter(option: Option, amount: number, you: Seat, names: Names): string | null {
  const changed = byClearing(option).flatMap((all) => all.findLast((r) => r.from <= amount) ?? []);
  return changed.length > 0 ? `Then ${changed.map((r) => says(r, you, names)).join(', and ')}.` : null;
}

/** The same for every number that can move: "With 2 or more, nobody rules Fox 1." */
export function ruleChanges(option: Option, you: Seat, names: Names): string[] {
  if (option.param?.type !== 'count') return [];
  const { min, max } = option.param;
  return byClearing(option).flatMap((changes) =>
    changes.map((change, i) => {
      const upTo = (changes[i + 1]?.from ?? max + 1) - 1;
      const { from } = change;
      const when =
        from <= min && upTo === max
          ? 'Then'
          : upTo === from
            ? `With ${from === max ? `all ${from}` : from},`
            : upTo === max
              ? `With ${from} or more,`
              : `With ${from} to ${upTo},`;
      return `${when} ${says(change, you, names)}.`;
    }),
  );
}
