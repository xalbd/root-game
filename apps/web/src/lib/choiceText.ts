import { type CardId, findCard, type Option, type Place, type Subject } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { itemName } from '../ui/icons.tsx';
import {
  type Choice,
  cardOfThing,
  clearingOfThing,
  type Facet,
  type Picks,
  type Spread,
  type Thing,
} from './choose.ts';
import { type Names, warriors } from './names.ts';

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Actions that every faction can have. A faction's own are in its registry entry. */
const ACTIONS: Record<string, string> = {
  craft: 'Craft a card',
  takeDominance: 'Take a dominance card',
  activateDominance: 'Activate a dominance card',
  formCoalition: 'Form a coalition',
  move: 'Move',
  battle: 'Battle',
};
/** Crafted cards that can be used have an action of their own, such as "use:tax-collector-fox-1". */
export const usedCard = (action: string): CardId | null => {
  const id = action.startsWith('use:') ? action.slice('use:'.length) : null;
  return id !== null && findCard(id) ? id : null;
};

/** For a button that covers several options, and for actions that are listed as unavailable. */
export function actionName(action: string, faction: string): string {
  const card = usedCard(action);
  if (card) return findCard(card)?.name ?? '';
  const name = factionUi(faction).actions[action] ?? ACTIONS[action];
  return name ?? upper(action.replace(/([A-Z])/g, (letter) => ` ${letter.toLowerCase()}`));
}
export function groupName(options: readonly Option[], faction: string): string {
  const [first] = options;
  if (!first) return '';
  return options.every((o) => o.label === first.label) ? first.label : actionName(first.action, faction);
}

const clearingOf = (p: Place | undefined) => (p?.at === 'clearing' ? p.clearing : null);

export function placeName(p: Place, names: Names): string {
  switch (p.at) {
    case 'clearing':
      return names.clearing(p.clearing);
    case 'forest':
      return `forest ${p.forest}`;
    case 'hand':
      return `${names.seat(p.seat)}'s hand`;
    case 'play':
      return `${names.seat(p.seat)}'s play area`;
    case 'pile':
      return factionUi(names.faction(p.seat)).piles[p.pile] ?? p.pile;
    case 'items':
      return `${names.seat(p.seat)}'s items`;
    case 'supply':
      return `${names.seat(p.seat)}'s supply`;
    case 'deck':
      return 'the deck';
    case 'discard':
      return 'the discard pile';
    case 'available':
      return 'beside the map';
  }
}
export function subjectName(s: Subject, names: Names): string {
  switch (s.type) {
    case 'card':
      return names.card(s.card);
    case 'item':
      return itemName(s.item);
    case 'warrior':
      return `${names.seat(s.seat)}'s warriors`;
    case 'pawn':
      return `${names.seat(s.seat)}'s pawn`;
    case 'piece':
      return upper(names.pieces({ ...s, count: 1 }).replace(/^an? /, ''));
  }
}

const isOnMap = (p: Place | undefined): p is Place => p?.at === 'clearing' || p?.at === 'forest';

/** "Move 2 warriors from Mouse 5 (left) to Fox 1 (top left)" */
export function describeOption(o: Option, names: Names, amount?: number): string {
  const from = isOnMap(o.from) && placeName(o.from, names);
  const to = isOnMap(o.to) && placeName(o.to, names);
  return [
    o.label,
    o.target !== undefined && names.seat(o.target),
    amount !== undefined && (o.subject?.type === 'warrior' ? warriors(amount) : amount),
    from && `from ${from}`,
    to && `${from ? 'to' : 'in'} ${to}`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Asks for one facet, and says what is known already. */
export function question(facet: Facet, known: Picks, example: Option, label: string, names: Names): string {
  const at = (f: 'from' | 'to') => {
    const id = clearingOfThing(known[f] ?? '');
    return id === null ? null : names.clearing(id);
  };
  const [from, to] = [at('from'), at('to')];
  switch (facet) {
    case 'from':
      return `${label}${to ? ` to ${to}` : ''} from which clearing?`;
    case 'to': {
      const card =
        example.subject?.type === 'card' && known.subject ? ` ${names.card(example.subject.card)}` : '';
      if (example.to?.at !== 'clearing') return `${label}:${card} to where?`;
      return from ? `${label} from ${from} to which clearing?` : `${label} in which clearing?`;
    }
    case 'target':
      return `${label} whom${to ? ` in ${to}` : ''}?`;
    case 'subject':
    case 'card': {
      const isCard = facet === 'card' || example.subject?.type === 'card';
      return `${label}${to ? ` in ${to}` : ''}: ${isCard ? 'which card' : 'which one'}?`;
    }
    default:
      return `${label}: which way?`;
  }
}

export function choiceLabel(facet: Facet, { options }: Choice, names: Names, faction: string): string {
  const [example] = options;
  switch (facet) {
    case 'action':
      return options.length === 1 ? describeOption(example, names) : groupName(options, faction);
    case 'from':
    case 'to': {
      const place = example[facet];
      return place ? upper(placeName(place, names)) : example.label;
    }
    case 'target':
      return example.target === undefined ? 'Nobody' : names.seat(example.target);
    case 'subject':
      return example.subject ? subjectName(example.subject, names) : example.label;
    case 'card':
      return example.card === undefined ? example.label : names.card(example.card);
    default:
      return example.label;
  }
}

/** For the list you get by clicking a clearing or a card first. */
export function lookLabel({ picks, options }: Choice, names: Names, faction: string): string {
  const label = groupName(options, faction);
  if (picks.from) return `${label} from here`;
  if (picks.to) return clearingOf(options[0].from) ? `${label} to here` : `${label} here`;
  return options.length === 1 ? describeOption(options[0], names) : label;
}

export const leftToChoose = (left: number, total: number) =>
  left === 0 ? 'All chosen.' : left === total ? `Choose ${total}.` : `${left} more to choose.`;

/** What was clicked first. */
export function thingName(thing: Thing, names: Names): string {
  const [clearing, card] = [clearingOfThing(thing), cardOfThing(thing)];
  if (clearing) return names.clearing(clearing);
  if (card) return names.card(card);
  return thing.startsWith('forest:') ? `Forest ${thing.slice('forest:'.length)}` : 'This';
}
/** Where an amount is taken from or goes to, or which card or piece it is. */
export const spreadLabel = ({ thing, subject }: Spread, names: Names): string =>
  subject ? subjectName(subject, names) : thingName(thing, names);

const WAYS_OUT = ['end', 'done', 'stop', 'decline', 'continue', 'resolve', 'defer'];
/** Moves on without doing anything else, so it comes last. */
export const isWayOut = (action: string) => WAYS_OUT.includes(action);
