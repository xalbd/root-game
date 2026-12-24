import type { Option } from '@root/engine';
import { thingOf } from '../lib/choose.ts';
import { rangeOf, rangeText } from '../lib/forecast.ts';
import { count, join, type Names } from '../lib/names.ts';
import { WithPlaces } from './WithPlaces.tsx';

/** What comes with putting something down, whatever the number: its cost, what it scores and what it sets off. */
export function OptionFacts({ options, names }: { options: Option[]; names: Names }) {
  const only = options.length === 1 ? options[0] : undefined;
  const all = options[0]?.consequences?.filter((text) =>
    options.every((o) => o.consequences?.includes(text)),
  );
  return (
    <>
      {only?.obstacle && (
        <p className="font-normal">
          <WithPlaces text={only.obstacle} />
        </p>
      )}
      {only && <CostsAndPoints option={only} names={names} />}
      {only?.battle && (
        <p className="font-normal">
          {only.battle.attacker === undefined
            ? `You deal ${rangeText(rangeOf(only.battle, 'attacker'))}, they deal `
            : `${names.seat(only.battle.attacker)} deals ${rangeText(rangeOf(only.battle, 'attacker'))}, the defender `}
          {rangeText(rangeOf(only.battle, 'defender'))}.
        </p>
      )}
      {all?.map((text) => (
        <p key={text} className="font-normal">
          <WithPlaces text={text} />
        </p>
      ))}
    </>
  );
}

/** "2 wood from Fox 1 and Rabbit 9", and what it scores. */
function CostsAndPoints({ option: { costs = [], points }, names }: { option: Option; names: Names }) {
  const kinds = [...Map.groupBy(costs, (c) => thingOf(c.subject)).values()];
  if (costs.length === 0 && !points) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 font-normal">
      {kinds.map((group) => {
        const [{ subject } = {}] = group;
        if (subject?.type !== 'piece') return null;
        const count = group.reduce((n, c) => n + c.count, 0);
        const places = group.flatMap((c) =>
          c.from.at === 'clearing' ? [names.shortClearing(c.from.clearing)] : [],
        );
        return (
          <span key={subject.name}>
            Costs {names.pieces({ ...subject, count })} from <WithPlaces text={join(places)} />
          </span>
        );
      })}
      {points ? <strong className="font-semibold">+{count(points, 'point')}</strong> : null}
    </p>
  );
}
