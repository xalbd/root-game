import {
  type ClearingId,
  type Decision,
  findCard,
  type Intent,
  type Json,
  type Option,
  type Param,
  type Place,
  type Seat,
  type Subject,
} from '@root/engine';

/*
 * The one place where what the player does with their hands becomes a choice the engine offered.
 *
 * Every option says what it moves, from where, to where and against whom. A gesture fixes some of those facets:
 * a button fixes the action, a click on a clearing or a card fixes one of the others, and dropping something
 * fixes several at once (lib/drop.ts). We narrow the options down until one is left, and then ask for its parameter. No rules
 * live here: if an option isn't in the list, it can't be chosen.
 */

/** In the order we ask for them. */
const FACETS = ['action', 'subject', 'from', 'to', 'target', 'card', 'id'] as const;
export type Facet = (typeof FACETS)[number];
export type Picks = Partial<Record<Facet, string>> & {
  /** Only these options, by id. */
  among?: readonly string[];
};

/** Something on the table that can be clicked: `clearing:c1`, `forest:A`, `card:anvil-fox-1`, `item:sword-1:sword`. */
export type Thing = string;
export const clearingThing = (id: string): Thing => `clearing:${id}`;
/** A warrior with a name of its own. */
export const championThing = (seat: Seat, name: string): Thing =>
  thingOf({ type: 'piece', seat, kind: 'warrior', name });
export const isChampion = (thing: Thing) => thing.startsWith('piece:warrior:');
export const cardThing = (id: string): Thing => `card:${id}`;
const parse = (kind: string, thing: Thing) =>
  thing.startsWith(`${kind}:`) ? thing.slice(kind.length + 1) : null;
export const clearingOfThing = (thing: Thing) => parse('clearing', thing);
export const cardOfThing = (thing: Thing) => parse('card', thing);

export interface Draft {
  /** A draft for any other decision is ignored, so an old one can never answer a new question. */
  decisionId: string | null;
  /** What was clicked, when no action has been picked yet. */
  look: Thing | null;
  /** One entry per gesture, so that Back can take off the last. */
  steps: Picks[];
  amount: number | null;
  /** How many were put down together, for when it is not yet clear what that means. */
  held: number | null;
  /** What was clicked last, if it doesn't fit what was begun. */
  wrong: Thing | null;
  /** For a subset or an allocation: how many of each key. */
  spread: Record<string, number>;
}
export const emptyDraft: Draft = {
  decisionId: null,
  look: null,
  steps: [],
  amount: null,
  held: null,
  wrong: null,
  spread: {},
};

export type Gesture =
  /** `isBrief` if the button names only the action, and not which card it would spend. */
  | { type: 'pick'; picks: Picks; isBrief?: boolean }
  | { type: 'thing'; thing: Thing }
  /** Something was put down in a place, which can mean any of these options. `amount` is how many were held. */
  | { type: 'drop'; ids: readonly string[]; amount?: number }
  | { type: 'amount'; value: number }
  /** One more or fewer of this key of a subset or an allocation. */
  | { type: 'add'; key: string; by: 1 | -1 }
  | { type: 'confirm' }
  | { type: 'back' }
  | { type: 'cancel' };

export interface Choice {
  picks: Picks;
  /** The options this leads to. There is at least one. */
  options: [Option, ...Option[]];
}
export type CountParam = Extract<Param, { type: 'count' }>;
export type SpreadParam = Exclude<Param, { type: 'count' }>;
export interface Spread {
  key: string;
  thing: Thing;
  subject: Subject | null;
  max: number;
  value: number;
}

export type Stage =
  | { at: 'start' }
  | { at: 'look'; thing: Thing; choices: Choice[] }
  /** `others` are the few options that do something else, such as declining. */
  | { at: 'choose'; facet: Facet; choices: Choice[]; others: Option[]; known: Picks; example: Option }
  | { at: 'amount'; option: Option; param: CountParam }
  | { at: 'spread'; option: Option; param: SpreadParam; spread: Spread[]; left: number; others: Option[] }
  | { at: 'confirm'; option: Option; amount: number | null };

/** `clearing:c1`, `card:anvil-fox-1`: what it is, then its other fields. */
export function thingOf(x: Place | Subject): Thing {
  const kind = 'at' in x ? x.at : x.type;
  const rest = Object.entries(x).filter(([field]) => field !== 'at' && field !== 'type');
  return [kind, ...rest.sort(([a], [b]) => (a < b ? -1 : 1)).map(([, value]) => value)].join(':');
}

function facetOf(o: Option, facet: Facet): string {
  switch (facet) {
    case 'action':
      return o.action;
    case 'subject':
      return o.subject ? thingOf(o.subject) : '';
    case 'from':
      return o.from ? thingOf(o.from) : '';
    case 'to':
      return o.to ? thingOf(o.to) : '';
    case 'target':
      return o.target === undefined ? '' : String(o.target);
    case 'card':
      return o.card === undefined ? '' : cardThing(o.card);
    case 'id':
      return o.id;
  }
}

const fits = (o: Option, picks: Picks) =>
  (picks.among?.includes(o.id) ?? true) &&
  FACETS.every((f) => picks[f] === undefined || picks[f] === facetOf(o, f));
const narrow = (options: Option[], steps: Picks[]) =>
  options.filter((o) => steps.every((picks) => fits(o, picks)));
/** What the choices so far leave. */
export const optionsLeft = (d: Decision, draft: Draft) => narrow(d.options, draft.steps);
const known = (steps: Picks[]): Picks => Object.assign({}, ...steps);

function choicesFor(options: Option[], facet: Facet): Choice[] {
  return [...Map.groupBy(options, (o) => facetOf(o, facet))].map(([value, group]) => ({
    picks: { [facet]: value },
    options: group as Choice['options'],
  }));
}
/** What picks each player, while the question is which player. That can also be whose hand a card comes from or goes to. */
export function playersAsked(stage: Stage): Map<Seat, Picks> {
  const asked = new Map<Seat, Picks>();
  if (stage.at !== 'choose') return asked;
  const { facet, choices } = stage;
  for (const { picks, options } of choices) {
    const [{ target }] = options;
    const isPlayer =
      facet === 'target' ||
      ((facet === 'from' || facet === 'to') && options.every((o) => o[facet]?.at === 'hand'));
    if (isPlayer && target !== undefined) asked.set(target, picks);
  }
  return asked;
}
const varies = (options: Option[], facet: Facet) =>
  options.some((o) => facetOf(o, facet) !== facetOf(options[0] as Option, facet));

/* What the keys of a subset or an allocation are. Without a subject they are ids of clearings or cards. */
function subjectOfKey(param: SpreadParam, key: string): Subject | null {
  return param.keys?.[key] ?? null;
}
function thingOfKey(param: SpreadParam, key: string): Thing {
  const subject = subjectOfKey(param, key);
  if (subject) return thingOf(subject);
  return param.type === 'subset' ? cardThing(key) : clearingThing(key);
}
export const totalOf = (p: SpreadParam) => (p.type === 'subset' ? p.size : p.total);
/** The fewest that will do. For most questions that is all of them. */
const leastOf = (p: SpreadParam) => p.min ?? totalOf(p);
/** "2", or "1 to 4". */
export const howMany = (p: SpreadParam) =>
  leastOf(p) < totalOf(p) ? `${leastOf(p)} to ${totalOf(p)}` : `${totalOf(p)}`;
/** Whether what was chosen so far can be sent. */
export const isEnough = ({ param, left }: SpreadStage) => totalOf(param) - left >= leastOf(param);
/** How many are left to choose, and why some of the others won't do any more. */
export function progress(stage: SpreadStage): string {
  const { param, left, spread } = stage;
  const chosen = totalOf(param) - left;
  if (chosen === 0) return `Choose ${howMany(param)}.`;
  if (left === 0) return 'All chosen.';
  const reached = spread.map((s) => (s.value === 0 ? limitReached(stage, s)?.why : undefined));
  const sofar = leastOf(param) < totalOf(param) ? `${chosen} chosen.` : `${left} more to choose.`;
  return [sofar, ...new Set(reached.filter((why) => why !== undefined))].join(' ');
}

export function spreadOf(param: SpreadParam, values: Record<string, number>): Spread[] {
  const limits: [string, number][] =
    param.type === 'subset' ? param.of.map((key) => [key, 1]) : Object.entries(param.max);
  return limits.map(([key, max]) => ({
    key,
    thing: thingOfKey(param, key),
    subject: subjectOfKey(param, key),
    max,
    value: Math.min(max, values[key] ?? 0),
  }));
}
/** Items of one kind are interchangeable, so an option that uses one could use any other. */
export const isAlike = (subject: Subject, thing: Thing): boolean =>
  subject.type === 'item' && thing.startsWith('item:') && thing.endsWith(`:${subject.item}`);
export const isSpread = (p: Param | undefined): p is SpreadParam => p !== undefined && p.type !== 'count';
export const mentions = (o: Option, thing: Thing): boolean =>
  FACETS.some((f) => facetOf(o, f) === thing) ||
  (o.spends ?? []).some((card) => cardThing(card) === thing) ||
  (o.costs ?? []).some((c) => isAlike(c.subject, thing)) ||
  (isSpread(o.param) && spreadOf(o.param, {}).some((s) => s.thing === thing));

/** What can be done with something: leave it, enter it, spend it, or act in it. */
export function choicesAt(d: Decision, thing: Thing): Choice[] {
  const found = new Map<string, Choice>();
  const add = (o: Option, picks: Picks) => {
    const key = JSON.stringify(picks);
    const same = found.get(key);
    if (same) same.options.push(o);
    else found.set(key, { picks, options: [o] });
  };
  for (const facet of ['subject', 'from', 'to', 'card'] as const) {
    for (const o of d.options) {
      // What is replaced stays where it is, so its place is asked for only once.
      if (facet === 'from' && facetOf(o, 'to') === thing) continue;
      if (facetOf(o, facet) === thing) add(o, { action: o.action, [facet]: thing });
    }
  }
  for (const o of d.options) {
    if (!FACETS.some((f) => facetOf(o, f) === thing) && mentions(o, thing)) add(o, { action: o.action });
  }
  return [...found.values()];
}

/**
 * What a click on something begins by itself, because only one thing can be done with it. A card is read first,
 * and a single option is still to be seen and agreed to.
 */
function onlyUse(d: Decision, thing: Thing): Picks | null {
  const [only, another] = thing.startsWith('card:') ? [] : choicesAt(d, thing);
  return only && !another && only.options.length > 1 ? only.picks : null;
}
/** Whether nothing has been clicked but such a thing. */
const isOnlyUse = (d: Decision, { look, steps }: Draft): boolean =>
  look !== null && steps.length === 1 && JSON.stringify(steps[0]) === JSON.stringify(onlyUse(d, look));

/** Has no place or card to click, only a button. */
export const isGivingUp = (o: Option) => o.causesTurmoil === true && o.to === undefined;

/** Has nothing on the table to click, only a button. */
const isPlainAnswer = (o: Option) => !o.subject && !o.card && !o.from && !o.to;
/** The clearing that pieces are to be chosen in outside of a battle. */
export const takenFrom = ({ options: [first, ...others] }: Decision): ClearingId | null =>
  first?.param && first.from?.at === 'clearing' && others.length === 0 && first.subject === undefined
    ? first.from.clearing
    : null;

/** The only thing to do, besides moving on or giving up, when that is all the question is about. */
function onlyOption(d: Decision): Option | null {
  if (d.kind === 'turn.action') return null;
  const rest = d.options.filter((o) => !isWayOut(o.action) && !isGivingUp(o));
  const [only, another] = rest.length > 1 ? rest.filter((o) => !isPlainAnswer(o)) : rest;
  return only && !another ? only : null;
}

/** Whether what was clicked has nothing to do with the question. Then that stays as it was. */
export const isBesideThePoint = (d: Decision, draft: Draft): boolean =>
  draft.decisionId === d.id && draft.look !== null && choicesAt(d, draft.look).length === 0;

/** Two things clicked one after the other, such as a clearing to move from and one to move to. */
function pair(d: Decision, first: Thing, second: Thing): Picks[] | null {
  const ways: [Facet, Facet][] = [
    ['from', 'to'],
    ['subject', 'to'],
    ['card', 'to'],
    ['subject', 'from'],
    ['card', 'from'],
    ['card', 'subject'],
    ['to', 'subject'],
    ['to', 'card'],
    ['from', 'card'],
    ['from', 'subject'],
    ['subject', 'card'],
  ];
  for (const [a, b] of ways) {
    const steps = [{ [a]: first }, { [b]: second }];
    if (narrow(d.options, steps).length > 0) return steps;
  }
  return null;
}

const WAYS_OUT = [
  'end',
  'done',
  'stop',
  'decline',
  'continue',
  'resolve',
  'defer',
  'stay',
  'takeNothing',
  'returnAll',
  'nothing',
  'back',
];
/** Moves on without doing anything else, so it comes last. */
export const isWayOut = (action: string) => WAYS_OUT.includes(action);

const ANSWERS = ['decline', 'defer', 'takeNothing', 'nothing', 'back'];
/** Goes on with the turn, as printed on the board. Saying no to a question, or anything in a battle, does not. */
export const isNextStep = ({ kind }: Decision, action: string) =>
  isWayOut(action) && !ANSWERS.includes(action) && !kind.startsWith('battle.');

/**
 * If the question is really about one thing, such as where to place the keep or whether to march on, it is asked at
 * once instead of behind a button. The rest are the ways out.
 */
function mainQuestion(d: Decision): { main: Option[]; others: Option[] } | null {
  const groups = [...Map.groupBy(d.options, (o) => o.action).values()];
  const isQuestion = (group: Option[]) => group.length > 1 || isSpread(group[0]?.param);
  const [main, another] = groups.filter(isQuestion);
  if (!main || another) return null;
  // Why other actions can't be done has to be read first, unless the map can show at once where this one can.
  const isPlace = (o: Option) => o.to?.at === 'clearing' || o.to?.at === 'forest';
  if (!main.every(isPlace) && d.unavailable.some((u) => u.action !== main[0]?.action)) return null;
  const others = groups.flatMap((group) => (group === main ? [] : group));
  return others.every((o) => isWayOut(o.action) || o.causesTurmoil) ? { main, others } : null;
}

export function stageOf(d: Decision, before: Draft): Stage {
  const draft = before.decisionId === d.id ? before : emptyDraft;
  if (draft.steps.length > 0) return ask(d.options, draft, []) ?? { at: 'start' };
  if (draft.look) return { at: 'look', thing: draft.look, choices: choicesAt(d, draft.look) };
  const question = mainQuestion(d);
  return (question && ask(question.main, draft, question.others)) ?? { at: 'start' };
}

function ask(options: Option[], draft: Draft, others: Option[]): Stage | null {
  const left = narrow(options, draft.steps);
  const [option] = left;
  if (!option) return null;
  if (left.length > 1) {
    const facet = FACETS.find((f) => varies(left, f)) ?? 'id';
    const picks = { ...known(draft.steps) };
    // What all of them share needs no question, but belongs in the wording of the next one.
    for (const f of FACETS) if (!varies(left, f)) picks[f] ??= facetOf(option, f);
    return { at: 'choose', facet, choices: choicesFor(left, facet), others, known: picks, example: option };
  }
  const { param } = option;
  if (!param || (param.type === 'count' && draft.amount !== null))
    return { at: 'confirm', option, amount: draft.amount };
  if (param.type === 'count') return { at: 'amount', option, param };
  const spread = spreadOf(param, draft.spread);
  const used = spread.reduce((n, s) => n + s.value, 0);
  return { at: 'spread', option, param, spread, left: totalOf(param) - used, others };
}

/** The only value there is, if the player has no choice. */
function onlyValue(p: Param | undefined): Json | undefined {
  if (p?.type === 'count' && p.min === p.max) return p.min;
  if (p?.type === 'subset' && leastOf(p) === p.of.length) return p.of;
  if (p?.type === 'allocate' && leastOf(p) === p.total) {
    const all = Object.entries(p.max);
    if (all.length === 1) return Object.fromEntries(all.map(([key]) => [key, p.total]));
    if (all.reduce((n, [, max]) => n + max, 0) === p.total) return p.max;
  }
  return undefined;
}

export interface Chosen {
  optionId: string;
  param?: Json;
}
/** Why an option needs a second look before it is sent, or null. */
export type Warning = (o: Option) => string | null;

/** Whether pressing one button that shows all of this option may send it. */
export const isImmediate = (o: Option, warning: Warning) =>
  warning(o) === null && (o.param === undefined || onlyValue(o.param) !== undefined);

/** Whether a card leaves the hand for it. One in a pile, such as the Decree, is not lost that way. */
const usesCard = (o: Option) =>
  (o.card !== undefined && o.from?.at !== 'pile') ||
  (o.spends?.length ?? 0) > 0 ||
  (o.subject?.type === 'card' && o.from?.at === 'hand');
/** The last card in hand, which nobody picked and the button doesn't name. */
const losesUnnamedCard = (o: Option) => {
  const card = usesCard(o) && o.card !== undefined && !o.action.startsWith('use:') && findCard(o.card);
  return card ? !o.label.includes(card.name) : false;
};

/** Apply a gesture. When it completes a choice, `chosen` is what to send. */
export function perform(
  d: Decision,
  before: Draft,
  g: Gesture,
  warning: Warning,
): { draft: Draft; chosen?: Chosen } {
  const draft =
    before.decisionId === d.id && !isBesideThePoint(d, before) ? before : { ...emptyDraft, decisionId: d.id };
  const stage = stageOf(d, draft);
  const send = (option: Option, param: Json | undefined) => ({
    draft: emptyDraft,
    chosen: { optionId: option.id, ...(param === undefined ? {} : { param }) },
  });
  const pick = (steps: Picks[], isComplete: (o: Option) => boolean) => {
    const next: Draft = {
      ...draft,
      steps: [...draft.steps, ...steps],
      amount: null,
      wrong: null,
      spread: {},
    };
    const [option, another] = narrow(d.options, next.steps);
    if (!option) return { draft };
    if (!another && draft.held !== null && option.param?.type === 'count')
      return sendHeld(option, draft.held) ?? { draft: next };
    if (another || !isImmediate(option, warning) || !isComplete(option)) return { draft: next };
    return send(option, onlyValue(option.param));
  };
  /** As many of them as were held, or null if there are never that many to choose from. */
  const sendHeld = (option: Option, held: number) => {
    if (option.param?.type !== 'count') return null;
    const { min, max } = option.param;
    const amount = Math.min(max, Math.max(min, held));
    if (warning(option) === null) return send(option, amount);
    return { draft: { ...emptyDraft, decisionId: d.id, steps: [{ among: [option.id] }], amount } };
  };
  /** Nothing is sent before the player has seen all of it. What they had no choice in counts as seen. */
  const isSeen = (steps: Picks[]) => (o: Option) => {
    const all = known([...draft.steps, ...steps]);
    const alike = d.options.filter((x) => x.action === o.action);
    const isMove = o.from?.at === 'clearing' && o.to?.at === 'clearing' && all.from && all.to;
    // Picking up a piece and putting it on the map says what is wanted too.
    const isPlaced = o.subject?.type === 'piece' && o.from?.at === 'supply' && all.subject && all.to;
    const isAsked = all.action !== undefined || alike.length === d.options.length;
    if (!isAsked && !isMove && !isPlaced && !mainQuestion(d)?.main.includes(o)) return false;
    if (all.card === undefined && losesUnnamedCard(o)) return false;
    return FACETS.every((f) => f === 'action' || f === 'id' || all[f] !== undefined || !varies(alike, f));
  };
  /** A second click on what was just chosen takes it back. */
  const isJustChosen = (thing: Thing): boolean => {
    const last = draft.steps.at(-1);
    if (last?.id === undefined) return last !== undefined && Object.values(last).includes(thing);
    return d.options.some((o) => o.id === last.id && mentions(o, thing));
  };
  const takeBack = () => perform(d, { ...draft, look: null, amount: null }, { type: 'back' }, warning);

  switch (g.type) {
    case 'cancel':
      return { draft: emptyDraft };
    case 'back':
      if (draft.amount !== null) return { draft: { ...draft, amount: null } };
      return draft.steps.length === 0 || isOnlyUse(d, draft)
        ? { draft: emptyDraft }
        : { draft: { ...draft, steps: draft.steps.slice(0, -1), wrong: null, spread: {} } };
    case 'pick': {
      // A button for a whole option says all of it. The one that starts an action does so if it is the only one.
      const saysAll = g.picks.id !== undefined || Object.keys(g.picks).join() === 'action';
      if (saysAll) return pick([g.picks], (o) => !g.isBrief || !usesCard(o));
      return pick([g.picks], isSeen([g.picks]));
    }
    case 'drop': {
      const all = d.options.filter((o) => g.ids.includes(o.id));
      // An action that was chosen before still counts, if this can be part of it.
      const wanted = narrow(all, draft.steps);
      const [option, another] = wanted.length > 0 ? wanted : all;
      if (!option) return { draft };
      if (!another && isImmediate(option, warning)) return send(option, onlyValue(option.param));
      const sent = !another && g.amount !== undefined && sendHeld(option, g.amount);
      if (sent) return sent;
      const among = (wanted.length > 0 ? wanted : all).map((o) => o.id);
      return { draft: { ...emptyDraft, decisionId: d.id, steps: [{ among }], held: g.amount ?? null } };
    }
    case 'thing': {
      const { thing } = g;
      if (stage.at === 'spread') {
        const entry = stage.spread.find((s) => s.thing === thing);
        if (!entry) return isJustChosen(thing) ? takeBack() : { draft };
        if (isExchange(stage, entry)) return { draft: { ...draft, spread: { [entry.key]: 1 } } };
        const full = entry.value >= entry.max || stage.left === 0;
        if (!canPress(stage, entry)) return { draft };
        return { draft: setSpread(draft, entry, full ? 0 : entry.value + 1) };
      }
      if (stage.at === 'choose') {
        const left = narrow(d.options, draft.steps);
        const order = [stage.facet, 'from', 'to', 'subject', 'card'] as const;
        const facet = order.find((f) => varies(left, f) && left.some((o) => facetOf(o, f) === thing));
        if (facet) return pick([{ [facet]: thing }], isSeen([{ [facet]: thing }]));
        // The question is which of those there go, so a click on one of them, or beside them, is no mistake.
        if (stage.facet === 'subject' && left.every((o) => facetOf(o, 'from') === thing))
          return { draft: { ...draft, wrong: null } };
        if (isOnlyUse(d, draft)) {
          if (thing === draft.look) return { draft: emptyDraft };
          if (choicesAt(d, thing).length > 0)
            return perform(d, { ...emptyDraft, decisionId: d.id }, g, warning);
        }
        if (isJustChosen(thing)) return takeBack();
        if (draft.steps.length > 0) return { draft: { ...draft, wrong: thing } };
      }
      // One question at a time: this one is only waiting for a yes or a number.
      if ((stage.at === 'confirm' || stage.at === 'amount') && isJustChosen(thing)) return takeBack();
      if (stage.at === 'confirm' || stage.at === 'amount')
        return clearingOfThing(thing) ? { draft: { ...draft, wrong: thing } } : { draft };
      if (before.decisionId === d.id && before.look === thing) return { draft: emptyDraft };
      // Where there is only one thing to do, a click on its card or place says enough. A piece still has to go somewhere.
      const only = onlyOption(d);
      if (only && /^(card|clearing|forest):/.test(thing) && mentions(only, thing))
        return pick([{ id: only.id }], (o) => !usesCard(o));
      const both = draft.look && pair(d, draft.look, thing);
      if (both) return pick(both, isSeen(both));
      // Of no use here, so what is being looked at stays.
      if (stage.at === 'look' && choicesAt(d, thing).length === 0)
        return { draft: { ...draft, wrong: thing } };
      const use = onlyUse(d, thing);
      return { draft: { ...draft, look: thing, steps: use ? [use] : [], wrong: null } };
    }
    case 'add': {
      if (stage.at !== 'spread') return { draft };
      const entry = stage.spread.find((s) => s.key === g.key);
      if (!entry) return { draft };
      if (g.by > 0 && isExchange(stage, entry)) return { draft: { ...draft, spread: { [entry.key]: 1 } } };
      if (g.by > 0 && (stage.left === 0 || !canPress(stage, entry))) return { draft };
      return { draft: setSpread(draft, entry, entry.value + g.by) };
    }
    case 'amount': {
      if (stage.at !== 'amount') return { draft };
      const { min, max } = stage.param;
      const amount = Math.min(max, Math.max(min, Math.round(g.value)));
      return warning(stage.option) === null ? send(stage.option, amount) : { draft: { ...draft, amount } };
    }
    case 'confirm':
      if (stage.at === 'confirm') return send(stage.option, draft.amount ?? onlyValue(stage.option.param));
      if (stage.at !== 'spread' || !isEnough(stage)) return { draft };
      return send(stage.option, spreadValue(stage.param, stage.spread));
  }
}

const setSpread = (draft: Draft, { key, max }: Spread, value: number): Draft => ({
  ...draft,
  spread: { ...draft.spread, [key]: Math.min(max, Math.max(0, value)) },
});
function spreadValue(param: SpreadParam, spread: Spread[]): Json {
  const used = spread.filter((s) => s.value > 0);
  return param.type === 'subset'
    ? used.map((s) => s.key)
    : Object.fromEntries(used.map((s) => [s.key, s.value]));
}

export function toIntent(d: Decision, chosen: Chosen): Intent {
  return { decisionId: d.id, ...chosen };
}

/** What the table should point out for the choice in progress. */
export interface Marks {
  /** Can be chosen next. */
  legal: ReadonlySet<Thing>;
  /** Chosen already, or being looked at. */
  chosen: ReadonlySet<Thing>;
  /** Draw an arrow, once both are known. */
  arrow: { from: Thing; to: Thing } | null;
  /** How many of a subset or an allocation. */
  amounts: ReadonlyMap<Thing, { value: number; max: number }>;
  /** What sets a place apart from the others, such as "1 extra boot". */
  notes: ReadonlyMap<Thing, string>;
}
export const noMarks: Marks = {
  legal: new Set(),
  chosen: new Set(),
  arrow: null,
  amounts: new Map(),
  notes: new Map(),
};

/** Only where every way to choose the place has the same. */
function notesOn(options: readonly Option[]): Marks['notes'] {
  const byPlace = Map.groupBy(options, (o) => facetOf(o, 'to'));
  return new Map(
    [...byPlace].flatMap(([place, [first, ...rest]]) =>
      place && first?.note && rest.every((o) => o.note === first.note) ? [[place, first.note]] : [],
    ),
  );
}

/** What one of the things that can be done there would bring, before it is clear which. */
const notesAt = (options: readonly Option[]) => notesOn(options.filter((o) => o.note));

type SpreadStage = Extract<Stage, { at: 'spread' }>;
/** Another one instead, if there is only one to choose. */
const isExchange = ({ param }: SpreadStage, { value }: Spread) => totalOf(param) === 1 && value === 0;
/** When everything has been chosen, a click takes one back or exchanges it. */
export const canPress = (stage: SpreadStage, entry: Spread) =>
  entry.value > 0 || isExchange(stage, entry) || (stage.left > 0 && !limitReached(stage, entry));
/** As many as may be taken of some group that this one is in, such as cards of one suit. */
const limitReached = ({ param, spread }: SpreadStage, { key }: Spread) =>
  param.type === 'subset'
    ? param.atMost?.find(
        ({ count, of }) =>
          of.includes(key) && spread.filter((s) => s.value > 0 && of.includes(s.key)).length >= count,
      )
    : undefined;

/**
 * Where a question that can be answered in several ways begins. On a turn, the board, the pieces and the cards say so, and
 * nearly every place would be marked.
 */
const beginnings = (d: Decision): Thing[] =>
  d.as === undefined
    ? []
    : d.options.flatMap(({ from, to }) => {
        const place = [from, to].find((p) => p?.at === 'clearing' || p?.at === 'forest');
        return place ? [thingOf(place)] : [];
      });

export function marksFor(d: Decision, draft: Draft): Marks {
  const stage = stageOf(d, isBesideThePoint(d, draft) ? emptyDraft : draft);
  const isPlace = (thing: Thing | undefined): thing is Thing => /^(clearing|forest):/.test(thing ?? '');
  const real = (things: (Thing | undefined)[]) =>
    new Set(things.filter((x): x is Thing => x !== undefined && x !== ''));
  switch (stage.at) {
    case 'start': {
      const only = onlyOption(d);
      const card = only?.subject?.type === 'card' ? thingOf(only.subject) : undefined;
      const [from, to] = [only?.from, only?.to].map((p) => p && thingOf(p));
      return only
        ? { ...noMarks, legal: real([card, ...[from, to].filter(isPlace)]) }
        : {
            ...noMarks,
            legal: real(beginnings(d)),
            notes: d.as === undefined ? noMarks.notes : notesAt(d.options),
          };
    }
    case 'look': {
      const next = d.options.flatMap((o) =>
        [o.from, o.subject].some((x) => x && thingOf(x) === stage.thing) || facetOf(o, 'card') === stage.thing
          ? facetOf(o, 'to')
          : [],
      );
      return { ...noMarks, legal: real(next.filter(isPlace)), chosen: real([stage.thing]) };
    }
    case 'choose': {
      const { facet, choices, known: k } = stage;
      const left = narrow(d.options, draft.steps).filter((o) => o.action === stage.example.action);
      // Some may come from the supply, which is no place on the map.
      const place = (['from', 'to'] as const).find(
        (f) => varies(left, f) && left.some((o) => isPlace(facetOf(o, f)) || o[f]?.at === 'market'),
      );
      const legal = [
        ...(facet === 'subject' || facet === 'card' ? choices.map((c) => c.picks[facet]) : []),
        ...(facet !== 'action' && place ? left.map((o) => facetOf(o, place)) : []),
      ];
      // The only place there is has not been chosen yet, though only a card is left to choose.
      if (draft.steps.length === 0 && !place && facet === 'card' && isPlace(k.to))
        return { ...noMarks, legal: real([...legal, k.to]) };
      return {
        ...noMarks,
        legal: real(legal),
        chosen: real([k.from, k.to, k.subject, k.card]),
        notes: place === 'to' && facet !== 'action' ? notesOn(left) : noMarks.notes,
      };
    }
    case 'spread':
      return {
        ...noMarks,
        chosen: real([facetOf(stage.option, 'to')]),
        legal: real(stage.spread.filter((s) => canPress(stage, s)).map((s) => s.thing)),
        amounts: new Map(stage.spread.map((s) => [s.thing, { value: s.value, max: s.max }])),
      };
    default: {
      const [from, to] = [facetOf(stage.option, 'from'), facetOf(stage.option, 'to')];
      return {
        ...noMarks,
        chosen: real([from, to, facetOf(stage.option, 'subject'), facetOf(stage.option, 'card')]),
        arrow: isPlace(from) && isPlace(to) ? { from, to } : null,
      };
    }
  }
}
