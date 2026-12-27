import {
  type CardId,
  type Decision,
  findCard,
  findQuest,
  type Item,
  LANDMARKS,
  type LandmarkInfo,
  type Option,
  type Place,
  type Seat,
  type Subject,
} from '@root/engine';
import { factionUi, onTheirBoard } from '../factions/index.ts';
import {
  type Choice,
  cardOfThing,
  clearingOfThing,
  type Facet,
  isWayOut,
  type Picks,
  type Spread,
  type Thing,
  thingOf,
} from './choose.ts';
import { usedHireling } from './hirelings.ts';
import { itemName, type Names, upper, warriors } from './names.ts';

/** Actions that every faction can have. A faction's own are in its registry entry. */
const ACTIONS: Record<string, string> = {
  craft: 'Craft a card',
  hire: 'Hire somebody',
  giveHireling: 'Give a hireling',
  takeDominance: 'Take a dominance card',
  activateDominance: 'Activate a dominance card',
  formCoalition: 'Form a coalition',
  openPath: 'Open a path',
  move: 'Move',
  battle: 'Battle',
  ambush: 'Ambush',
  drive: 'Send away',
  flee: 'Move into a forest',
  sendAway: 'Send warriors away',
  give: 'Give a card',
  drawFromDeck: 'Draw from the deck',
  drawFromPond: 'Draw from the Pond',
  militia: 'Turn or place an enclave',
  assimilate: 'Remove an enclave',
  'advocate-fox': 'Fox clearings',
  'advocate-rabbit': 'Rabbit clearings',
  'advocate-mouse': 'Mouse clearings',
};
/** Crafted cards that can be used have an action of their own, such as "use:tax-collector-fox-1". */
export const usedCard = (action: string): CardId | null => {
  const id = action.startsWith('use:') ? action.slice('use:'.length) : null;
  return id !== null && findCard(id) ? id : null;
};

/** The same for a landmark, such as "use:blackmarket". */
export const usedLandmark = (action: string): LandmarkInfo | null =>
  LANDMARKS.find((x) => action === `use:${x.id}`) ?? null;

/** What a hireling or a landmark does is in their part of the Law, not in that of the faction whose turn it is. */
export const lawOfUse = (options: readonly Option[]): string | null => {
  const [action = '', another] = new Set(options.map((o) => o.action));
  if (another !== undefined) return null;
  if (usedHireling(action)) return '22.2';
  return usedLandmark(action) ? '24' : null;
};

/** Null for what has only its label. */
export const verbOf = (action: string, faction: string): string | null =>
  factionUi(faction).actions[action] ?? ACTIONS[action] ?? onTheirBoard(action)?.name ?? null;

/** For a button that covers several options, and for actions that are listed as unavailable. */
export function actionName(action: string, faction: string): string {
  const card = usedCard(action);
  if (card) return findCard(card)?.name ?? '';
  const landmark = usedLandmark(action);
  if (landmark) return landmark.name;
  const hireling = usedHireling(action);
  if (hireling) return factionUi(hireling.id).actions[action] ?? hireling.name;
  return verbOf(action, faction) ?? upper(action.replace(/([A-Z])/g, (letter) => ` ${letter.toLowerCase()}`));
}
export function groupName(options: readonly Option[], faction: string): string {
  const [first] = options;
  if (!first) return '';
  // "Build a citadel by showing Foxfolk Steel": the card is one more question.
  const what = (o: Option) => o.label.split(' by showing ')[0] ?? o.label;
  if (options.every((o) => o.label === first.label)) return first.label;
  return options.every((o) => what(o) === what(first)) && what(first) !== first.label
    ? what(first)
    : actionName(first.action, faction);
}

/** For a button that stands alone, where a label such as "Steal a random card from" would lack its end. */
export const startName = (options: readonly Option[], faction: string): string =>
  options[0]?.target === undefined ? groupName(options, faction) : actionName(options[0].action, faction);

const ORDER = ['first', 'second', 'third'];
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
    case 'box':
      return `${names.seat(p.seat)}'s board`;
    case 'supply':
      return `${names.seat(p.seat)}'s supply`;
    case 'deck':
      return 'the deck';
    case 'pond':
      return 'the Pond';
    case 'discard':
      return 'the discard pile';
    case 'available':
      return 'beside the map';
    case 'market':
      return `the ${ORDER[p.slot]} card at the Black Market`;
  }
}
export function subjectName(s: Subject, names: Names): string {
  switch (s.type) {
    case 'card':
      return names.card(s.card);
    case 'item':
      return names.item(s);
    case 'warrior':
      return `${names.seat(s.seat)}'s warriors`;
    case 'pawn':
      return `${names.seat(s.seat)}'s pawn`;
    case 'path': {
      const [a = '', b = ''] = s.path.split('-');
      return `The path between ${names.shortClearing(a)} and ${names.shortClearing(b)}`;
    }
    case 'piece': {
      const detail = factionUi(names.faction(s.seat)).pieces[s.name]?.detail;
      return `${upper(names.pieces({ ...s, count: 1 }).replace(/^an? /, ''))}${detail ? ` (${detail})` : ''}`;
    }
  }
}

/** What pieces to choose from have in common: "building", "plot", or just "piece". Null for anything else. */
export function sortOf(options: readonly Option[], names: Names): string | null {
  const sorts = options.map(({ subject }) => {
    if (subject?.type === 'warrior') return 'piece';
    if (subject?.type === 'path') return 'path';
    if (subject?.type !== 'piece') return null;
    return (
      factionUi(names.faction(subject.seat)).pieces[subject.name]?.sort ??
      (subject.kind === 'building' ? 'building' : 'piece')
    );
  });
  const [first = null, ...others] = new Set(sorts);
  return others.length === 0 ? first : sorts.includes(null) ? null : 'piece';
}

/** Then an amount is that of the others who go along. */
const isLed = ({ subject }: Option) => subject?.type === 'piece' && subject.kind === 'warrior';

const isOnMap = (p: Place | undefined): p is Place => p?.at === 'clearing' || p?.at === 'forest';

/** An enemy piece that makes way for one's own: it stays where it is. */
const isReplaced = (o: Option): o is Option & { subject: Subject & { seat: Seat }; to: Place } =>
  (o.subject?.type === 'warrior' || o.subject?.type === 'piece') &&
  o.subject.seat === o.target &&
  clearingOf(o.from) !== null &&
  clearingOf(o.from) === clearingOf(o.to);

/** "Move 2 warriors from Mouse 5 (left) to Fox 1 (top left)" */
export function describeOption(o: Option, names: Names, amount?: number): string {
  if (isReplaced(o)) {
    const what = o.subject.type === 'warrior' ? 'warrior' : subjectName(o.subject, names).toLowerCase();
    return `${o.label} ${names.seat(o.subject.seat)}'s ${what} in ${placeName(o.to, names)}`;
  }
  if (o.subject?.type === 'path')
    // "Open the path" names it already.
    return `${o.label.replace(/ the path$/, '')} ${subjectName(o.subject, names).replace('The', 'the')}${o.card ? ` with ${names.card(o.card)}` : ''}`;
  const from = isOnMap(o.from) && placeName(o.from, names);
  const to = isOnMap(o.to) && placeName(o.to, names);
  const isAtOnce = from !== false && from === to;
  const isGift = o.from?.at === 'hand' && o.to && 'seat' in o.to && o.to.seat !== o.from.seat;
  const receiver = isGift && o.target === undefined && o.to && 'seat' in o.to ? o.to.seat : null;
  // Someone else's warriors who come along with a pawn.
  const along = o.target !== undefined && o.subject?.type === 'pawn' && amount !== undefined;
  return [
    from || to ? placeless(o.label) : o.label,
    along
      ? `${amount} of ${names.seat(o.target as number)}'s warriors`
      : o.target !== undefined && names.seat(o.target),
    amount !== undefined && isLed(o) && amount > 0 && `with ${warriors(amount)}`,
    amount !== undefined &&
      !along &&
      !isLed(o) &&
      (o.subject?.type === 'warrior' ? warriors(amount) : amount),
    from && !isAtOnce && `from ${from}`,
    to && `${from && !isAtOnce ? 'to' : 'in'} ${to}`,
    receiver !== null && `to ${names.seat(receiver)}`,
    // "Free 2 warriors" has the number that lists of places get from its note.
    o.note && !o.label.includes(o.note) && `(${o.note})`,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * All that these could mean, in few words: what differs between them otherwise is still asked. `amount` is how many are
 * held.
 */
export function meaningsOf(
  options: readonly Option[],
  names: Names,
  faction: string,
  held?: number,
): string[] {
  const alike = Map.groupBy(options, ({ action, from, to, target }) =>
    JSON.stringify([action, isOnMap(from) && from, isOnMap(to) && to, target]),
  );
  const texts = [...alike.values()].map((group) => {
    const [first] = group as [Option, ...Option[]];
    const { note: _, ...rest } = first;
    const o = group.length === 1 ? first : { ...rest, label: groupName(group, faction) };
    if (o.param?.type !== 'count') return describeOption(o, names);
    const { min, max } = o.param;
    return describeOption(o, names, Math.min(max, Math.max(min, held ?? min)));
  });
  return [...new Set(texts)];
}

/** Without the end that a player's name would follow: "Give Cobbler to" */
const bare = (label: string) => label.replace(/ (to|of|from|with)$/, '');

/** "Start here", which goes on with "in Fox 1" */
const placeless = (label: string) => label.replace(/ (here|there)$/, '');

/** Whether an action already says which pile it is about. Not "Add Cobbler to Battle (Battle column)". */
const saysPile = (label: string, pile: string) =>
  pile
    .split(' ')
    .some((word) => word.length > 3 && label.toLowerCase().includes(word.toLowerCase().replace(/s$/, '')));

const isSame = (a: Subject | undefined, b: Subject | undefined) => a && b && thingOf(a) === thingOf(b);

const SHARED = ['takeDominance', 'activateDominance', 'formCoalition', 'openPath'];
/** Whether what is asked in general doesn't say yet what these choices are for: only one of its actions is left. */
export function needsQuestion(
  { kind, prompt }: Pick<Decision, 'kind' | 'prompt'>,
  option: Option,
  faction: string,
) {
  if (kind === 'turn.action' || SHARED.includes(option.action)) return true;
  return option.action.startsWith('use:') && !prompt.includes(actionName(option.action, faction));
}

/** Asks for one facet, and says what is known already. */
export function question(
  facet: Facet,
  known: Picks,
  choices: readonly Choice[],
  label: string,
  names: Names,
): string {
  const options = choices.flatMap((c) => c.options);
  const example = options[0] as Option;
  const at = (f: 'from' | 'to') => {
    const thing = known[f] ?? '';
    if (thing.startsWith('forest:')) return `forest ${thing.slice('forest:'.length)}`;
    const id = clearingOfThing(thing);
    return id === null ? null : names.clearing(id);
  };
  const [from, to] = [at('from'), at('to')];
  // "Replace a warrior of", with the name that belongs there if it is known.
  const isSettled = options.every((o) => o.target === example.target);
  const whole =
    isSettled && example.target !== undefined && bare(label) !== label
      ? `${label} ${names.seat(example.target)}`
      : bare(label);
  switch (facet) {
    case 'action':
      return 'What do you want to do?';
    case 'from':
      if (options.every((o) => o.from?.at === 'hand')) return `${bare(label)} from whom?`;
      if (!isOnMap(example.from)) return `${label}: from where?`;
      return `${placeless(whole)}${to ? ` to ${to}` : ''} from which clearing?`;
    case 'to': {
      const card =
        example.subject?.type === 'card' && known.subject ? ` ${names.card(example.subject.card)}` : '';
      if (options.every((o) => o.to?.at === 'hand'))
        return label.endsWith(' to') ? `${label} whom?` : `${label}:${card} to whom?`;
      if (options.every((o) => o.to?.at === 'market'))
        return `${label}: swap${card || ' a card'} for which one?`;
      if (!isOnMap(example.to)) return `${label}:${card} to where?`;
      const kind = example.to.at;
      const where = options.every((o) => o.to?.at === kind) ? `which ${kind}` : 'which clearing or forest';
      return from ? `${placeless(whole)} from ${from} to ${where}?` : `${placeless(whole)} in ${where}?`;
    }
    case 'target':
      if (options.some((o) => o.target === undefined)) return `${label}${to ? ` to ${to}` : ''}: with whom?`;
      return `${label} whom${to ? ` in ${to}` : ''}?`;
    case 'subject':
    case 'card': {
      const ways = waysOf(choices);
      if (ways) return `${ways.start}${ways.each.join(', or ')}?`;
      // "Take Dominance (Mouse) for which card?"
      const [bought, ...prices] = new Set(options.map((o) => o.label.split(' for ')[0]));
      if (facet === 'card' && prices.length === 0 && options.every((o) => o.label.includes(' for ')))
        return `${bought} for which card?`;
      const isCard = facet === 'card' || example.subject?.type === 'card';
      const sort = sortOf(options, names);
      // Either can be clicked first.
      if (
        facet === 'subject' &&
        sort &&
        sort !== 'piece' &&
        !to &&
        options.every((o) => o.to?.at === 'clearing')
      ) {
        return `${label}: which ${sort}, and in which clearing?`;
      }
      if (options.some(isLed) && options.some((o) => o.subject?.type === 'warrior'))
        return `${bare(label)}${from ? ` from ${from}` : ''}${to ? ` to ${to}` : ''}: who?`;
      if (facet === 'subject' && options.every((o) => o.subject?.type === 'warrior')) {
        const where = to ? ` in ${to}` : '';
        // The name of a card is no verb.
        if (usedCard(example.action)) return `${label.split(':')[0]}: whose warriors${where}?`;
        const what = bare(label);
        return / warriors?$/.test(what) ? `${what}${where}: whose?` : `${what} whose warrior${where}?`;
      }
      const place = known.to && example.to?.at === 'pile' ? placeName(example.to, names) : '';
      const pile = place && !saysPile(label, place) ? ` (${place})` : '';
      const isQuest = example.subject?.type === 'card' && findQuest(example.subject.card) !== undefined;
      const which = isQuest
        ? 'which quest'
        : isCard
          ? 'which card'
          : options.every((o) => o.subject?.type === 'item')
            ? 'which item'
            : isMixed(choices)
              ? 'which way'
              : `which ${sort && sort !== 'piece' ? sort : 'one'}`;
      return `${bare(label)}${to ? ` ${from && from !== to ? 'to' : 'in'} ${to}` : pile}: ${which}?`;
    }
    default: {
      // "Errand: score 2 points, or draw 2 cards?"
      const start = sharedStart(choices);
      const ways = choices.map((c) => c.options[0].label.slice(start.length));
      if (start && ways.length === 2) return `${start}${ways.join(', or ')}?`;
      // "Choose a leader"
      if (label.startsWith('Choose')) return label;
      // The same card in several ways, or several things that have only a name.
      const isOneThing =
        example.subject !== undefined && options.every((o) => isSame(o.subject, example.subject));
      return `${label}: which ${isOneThing ? 'way' : 'one'}?`;
    }
  }
}

/** Two things to do, of which only one is about a piece, so its label says more than the piece's name. */
function waysOf(choices: readonly Choice[]) {
  const start = sharedStart(choices);
  if (!start || !isMixed(choices) || choices.length !== 2) return null;
  return { start, each: choices.map((c) => c.options[0].label.slice(start.length)) };
}
/** Several things to do, not all of them with a piece: "Assault", or "Move, then assault" with the Ronin. */
const isMixed = (choices: readonly Choice[]) =>
  new Set(choices.map((c) => c.options[0].subject === undefined)).size > 1 &&
  new Set(choices.map((c) => c.options[0].label)).size === choices.length;
/** What the question has said already, so that the buttons don't repeat it. Null if they need their whole label. */
export function startOf(facet: Facet, choices: readonly Choice[]): string | null {
  if (facet !== 'subject') return sharedStart(choices);
  return waysOf(choices)?.start ?? (isMixed(choices) ? null : '');
}
/** "Errand: ", if that is how all of them start. The question says it, so the buttons don't have to. */
export function sharedStart(choices: readonly Choice[]): string {
  const labels = choices.flatMap((c) => c.options.map((o) => o.label));
  const start = labels[0]?.match(/^[^:]+: /)?.[0] ?? '';
  return labels.every((label) => label.startsWith(start)) ? start : '';
}

/** Only if it is true of all of them. */
const noteOf = ([first, ...rest]: readonly Option[]) =>
  first?.note && rest.every((o) => o.note === first.note) ? ` (${first.note})` : '';

export function choiceLabel(
  facet: Facet,
  { options }: Choice,
  names: Names,
  faction: string,
  start: string | null = '',
): string {
  const [example] = options;
  if (start === null) return example.label;
  switch (facet) {
    case 'action':
      return options.length === 1 ? describeOption(example, names) : groupName(options, faction);
    case 'from':
    case 'to': {
      const place = example[facet];
      if (place?.at === 'hand') return names.seat(place.seat);
      return place ? upper(placeName(place, names)) + noteOf(options) : example.label;
    }
    case 'target':
      return example.target === undefined ? 'Alone' : names.seat(example.target);
    case 'subject':
      if (start) return upper(example.label.slice(start.length));
      if (example.subject?.type === 'warrior' && ['move', 'sendAway'].includes(example.action))
        return 'Warriors';
      // Crafted cards of several players can have the same name.
      if (
        example.subject?.type === 'card' &&
        example.from?.at === 'play' &&
        example.from.seat === example.target
      )
        return `${names.seat(example.target)}'s ${subjectName(example.subject, names)}`;
      return example.subject ? subjectName(example.subject, names) : example.label;
    case 'card':
      return example.card === undefined
        ? (example.note ?? example.label)
        : cardLabel(options, example.card, names);
    default:
      return upper(example.label.slice(start.length));
  }
}

/** "Sappers (Bird): fox clearings", but only the card if it can be used in several ways. */
function cardLabel([{ note }, ...others]: Choice['options'], card: CardId, names: Names): string {
  const { name } = findCard(card) ?? {};
  // "Loyal Vizier, bird"
  if (note && (!name || note.startsWith(name))) return note;
  return note && others.length === 0 ? `${names.card(card)}: ${note}` : names.card(card);
}

/** For the list you get by clicking a clearing or a card first. */
export function lookLabel({ picks, options }: Choice, names: Names, faction: string): string {
  const label = startName(options, faction);
  // A pile on a faction board is no place to do something in, and its name stands above.
  const place = picks.from ? options[0].from : picks.to ? options[0].to : undefined;
  // "Free 2 warriors" has its number already.
  const note = label.includes(options[0].note ?? '') ? '' : noteOf(options);
  if (place && !isOnMap(place)) return label + note;
  // "Start here" says it already.
  const what = label.replace(/ (here|there)$/, '');
  if (picks.from) return clearingOf(options[0].to) ? `${what} from here` : `${what} here`;
  if (picks.to)
    return `${what} ${isOnMap(options[0].from) && clearingOf(options[0].from) !== clearingOf(options[0].to) ? 'to here' : 'here'}${note}`;
  return options.length === 1 ? describeOption(options[0], names) : label;
}

/** What was clicked first. */
export function thingName(thing: Thing, names: Names): string {
  const [clearing, card] = [clearingOfThing(thing), cardOfThing(thing)];
  if (clearing) return names.clearing(clearing);
  if (card) return names.card(card);
  const [type, kind = '', name = '', seat] = thing.split(':');
  if (type === 'forest') return `Forest ${kind}`;
  if (type === 'path') return subjectName({ type: 'path', path: kind }, names);
  if (type === 'item') return itemName(name as Item);
  if (type === 'pile') return upper(factionUi(names.faction(Number(name))).piles[kind] ?? kind);
  return type === 'piece' ? upper(names.pieces({ seat: Number(seat), kind, name, count: 1 })) : 'This';
}
/** Where an amount is taken from or goes to, or which card or piece it is. */
export const spreadLabel = ({ thing, subject }: Spread, names: Names): string =>
  subject ? subjectName(subject, names) : thingName(thing, names);

/** As on the faction board. Ending the turn stays last, so that it never moves to where another button just was. */
export function inOrder<T>(all: readonly T[], faction: string, actionOf: (x: T) => string): T[] {
  const order = Object.keys(factionUi(faction).actions);
  const rank = (action: string) => {
    if (isWayOut(action)) return order.length + 1;
    return order.includes(action) ? order.indexOf(action) : order.length;
  };
  return all.toSorted((a, b) => rank(actionOf(a)) - rank(actionOf(b)));
}

/** Names of what can be done now on your turn, apart from ending it. */
export function possibleNow(
  { options, seat, as }: Pick<Decision, 'options' | 'seat' | 'as'>,
  faction: string,
): string[] {
  // Whom others are made to attack with is worth a name, or it reads like an action of one's own.
  const [forced, own] = [true, false].map((x) =>
    options.filter((o) => (o.battle !== undefined && ![seat, as].includes(o.battle.attacker)) === x),
  ) as [Option[], Option[]];
  const actions = new Set(own.map((o) => o.action).filter((action) => !isWayOut(action)));
  return [
    ...new Set(forced.map((o) => o.label)),
    ...inOrder([...actions], faction, (action) => action).map((action) => actionName(action, faction)),
  ];
}
