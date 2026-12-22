import type { Option } from '@root/engine';
import { type Choice, clearingOf, type Facet } from './choose.ts';
import { type Names, warriors } from './names.ts';

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** For actions that are listed as unavailable, which come without a label. */
export const actionName = (action: string) => (action === 'draw' ? 'Draw a card' : upper(action));

/** "Move 2 warriors from Middle (mouse) to North-west (fox)" */
export function describeOption(o: Option, names: Names, amount?: number): string {
  const from = clearingOf(o.from);
  const to = clearingOf(o.to);
  return [
    o.label,
    o.target !== undefined && names.seat(o.target),
    amount !== undefined && (o.subject?.type === 'warrior' ? warriors(amount) : amount),
    from && `from ${names.clearing(from)}`,
    to && `${from ? 'to' : 'in'} ${names.clearing(to)}`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function question(facet: Facet, { label, action }: Option): string {
  switch (facet) {
    case 'from':
      return `${label} from which clearing?`;
    case 'to':
      return action === 'move' ? `${label} to which clearing?` : `${label} in which clearing?`;
    case 'target':
      return `${label} whom?`;
    default:
      return 'Which one?';
  }
}

export function choiceLabel(facet: Facet, { example }: Choice, names: Names): string {
  const place = facet === 'from' || facet === 'to' ? clearingOf(example[facet]) : null;
  if (place) return names.clearing(place);
  if (facet === 'target') return example.target === undefined ? 'Nobody' : names.seat(example.target);
  if (facet === 'subject' && example.subject?.type === 'card') return names.card(example.subject.card);
  if (facet === 'card' && example.card !== undefined) return names.card(example.card);
  return example.label;
}

/** For the list you get by clicking a clearing first. */
export function lookLabel({ picks, example }: Choice): string {
  if (picks.from) return `${example.label} from here`;
  return clearingOf(example.from) ? `${example.label} to here` : `${example.label} here`;
}
