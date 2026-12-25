import type { Option } from '@root/engine';
import { count } from './names.ts';

/** What each of several choices scores, where that is what tells them apart. Otherwise null for all of them. */
export function worthOfEach(choices: readonly (readonly Option[])[]): (string | null)[] {
  const points = choices.map(([first, ...rest]) =>
    first?.points !== undefined && rest.every((o) => o.points === first.points) ? first.points : null,
  );
  const isDecisive = new Set(points.filter((n) => n !== null)).size > 1;
  return points.map((n) => (isDecisive && n !== null ? `scores ${n}` : null));
}

/** "+1 point", unless the name of the choice says so already. */
export const gain = ({ points, label }: Option): string | null =>
  points && !label.includes('point') ? `+${count(points, 'point')}` : null;
