import type { Decision, Option, Param } from '../core/decisions.ts';
import type { Json } from '../core/types.ts';

/** A whole number from 0 up to, but not including, `bound`. */
export type Pick = (bound: number) => number;

/** Fills in what an option asks for, at random. Of a count, as often the most as anything else. */
export function anyParam(p: Param | undefined, pick: Pick): Json | undefined {
  if (!p) return undefined;
  switch (p.type) {
    case 'count':
      return pick(2) === 0 ? p.max : p.min + pick(p.max - p.min + 1);
    case 'subset': {
      const chosen: string[] = [];
      const fits = (key: string) =>
        !chosen.includes(key) &&
        (p.atMost ?? []).every(
          ({ count, of }) => !of.includes(key) || chosen.filter((x) => of.includes(x)).length < count,
        );
      const min = p.min ?? p.size;
      const size = min + (p.size > min ? pick(p.size - min + 1) : 0);
      while (chosen.length < size) {
        const left = p.of.filter(fits);
        // The first ones can rule out all the others.
        if (left.length === 0 && chosen.length >= min) break;
        chosen.push(left[pick(left.length)] as string);
      }
      return chosen;
    }
    case 'allocate': {
      const units = Object.entries(p.max).flatMap(([key, n]) => Array.from({ length: n }, () => key));
      const chosen: Record<string, number> = {};
      const min = p.min ?? p.total;
      const size = min + (p.total > min ? pick(p.total - min + 1) : 0);
      for (let i = 0; i < size; i++) {
        const key = units.splice(pick(units.length), 1)[0] as string;
        chosen[key] = (chosen[key] ?? 0) + 1;
      }
      return chosen;
    }
  }
}

/** Without ways back to the question before, or a bot could go back and forth for ever. */
export function onwards(options: Option[]): Option[] {
  const others = options.filter((o) => o.action !== 'back');
  return others.length > 0 ? others : options;
}

/** Touches nothing on the table, so it most likely ends or skips something. */
export const goesOn = (o: Option) => !o.subject && !o.to && !o.from && !o.points && o.target === undefined;

/**
 * What a player might do without thinking long: first the kind of action, so that the many moves don't drown out the
 * rest, then one of its options. Points are welcome, stopping early and turmoil are not, unless
 * the player is about to stop.
 */
export function likelyOption(
  { options }: Decision,
  pick: Pick,
  { isStopping = false, habits = {} }: { isStopping?: boolean; habits?: Record<string, number> } = {},
): Option {
  const kinds = new Map<string, Option[]>();
  for (const o of onwards(options)) kinds.set(o.action, [...(kinds.get(o.action) ?? []), o]);
  const weighed = [...kinds].map(([action, same]) => {
    const best = Math.max(...same.map((o) => o.points ?? 0));
    const stops = same.every((o) => goesOn(o) || o.causesTurmoil);
    const eager = isStopping && same.every(goesOn) ? 60 : 1;
    return { same, best, weight: stops ? eager : (6 + 6 * best) * (habits[action] ?? 1) };
  });
  let at = pick(weighed.reduce((sum, w) => sum + w.weight, 0));
  const chosen = weighed.find((w) => {
    at -= w.weight;
    return at < 0;
  });
  const worthMost = chosen?.same.filter((o) => (o.points ?? 0) === chosen.best) ?? options;
  return worthMost[pick(worthMost.length)] as Option;
}
