import { getHireling } from '../content/hirelings.ts';
import { getCard } from '../content/index.ts';
import { getLandmark } from '../content/landmarks.ts';
import type { Option } from '../core/decisions.ts';
import type { Self } from '../core/module.ts';

/** Something a crafted card or a faction lets its owner do now. */
export interface Usable {
  /** Marks it as used, for this turn or this battle. */
  key: string;
  self: Self;
  options: Option[];
}

export const own = (self: Self, options: Option[]): Usable => ({
  key:
    self.card ?? self.landmark ?? (self.hireling ? `${self.hireling.id}.${self.hireling.part}` : 'faction'),
  self,
  options,
});

/** The options as they appear in a menu that may hold other actions too, so that ids and actions can't clash. */
export function ownOptions({ key, self, options }: Usable): Option[] {
  const name = nameOf(self);
  return options.map((o) => ({
    ...o,
    id: `use:${key}:${o.id}`,
    action: `use:${key}`,
    label: name ? `${name}: ${o.label}` : o.label,
  }));
}
function nameOf({ card, landmark, hireling }: Self): string | null {
  if (card !== null) return getCard(card).name;
  if (landmark) return getLandmark(landmark).name;
  return hireling ? getHireling(hireling.id).name : null;
}
