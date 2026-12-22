import type { ClearingId, Decision, Intent, Json, Option, Param, Place, Subject } from '@root/engine';

/*
 * The one place where what the player does with their hands becomes a choice the engine offered.
 *
 * Every option says what it moves, from where, to where and against whom. A gesture fixes some of those facets:
 * a button fixes the action, a click on the board fixes a place, and dropping a dragged piece will fix the subject
 * and both places at once. We narrow the options down until one is left. No rules live here: if an option
 * isn't in the list, it can't be chosen.
 */

/** In the order we ask for them. */
const FACETS = ['action', 'subject', 'from', 'to', 'target', 'card', 'id'] as const;
export type Facet = (typeof FACETS)[number];
export type Picks = Partial<Record<Facet, string>>;

export interface Draft {
  /** A draft for any other decision is ignored, so an old one can never answer a new question. */
  decisionId: string | null;
  /** The clearing being looked at, when no action has been picked yet. */
  look: ClearingId | null;
  /** One entry per gesture, so that Back can take off the last. */
  steps: Picks[];
  amount: number | null;
}
export const emptyDraft: Draft = { decisionId: null, look: null, steps: [], amount: null };

export type Gesture =
  | { type: 'pick'; picks: Picks }
  | { type: 'clearing'; clearing: ClearingId }
  | { type: 'amount'; value: number }
  | { type: 'confirm' }
  | { type: 'back' }
  | { type: 'cancel' };

export interface Choice {
  picks: Picks;
  /** One of the options this leads to, for labelling. */
  example: Option;
}
export type CountParam = Extract<Param, { type: 'count' }>;
export type Stage =
  | { at: 'start' }
  | { at: 'look'; clearing: ClearingId; choices: Choice[] }
  | { at: 'choose'; facet: Facet; choices: Choice[] }
  | { at: 'amount'; option: Option; param: CountParam; value: number }
  | { at: 'confirm'; option: Option }
  /** The option needs an input this version of the client can't ask for. */
  | { at: 'unsupported'; option: Option };

/** `clearing:nw`, `card:bake-sale-1`: what it is, then its other fields. */
function keyOf(x: Place | Subject): string {
  const kind = 'at' in x ? x.at : x.type;
  const rest = Object.entries(x).filter(([field]) => field !== 'at' && field !== 'type');
  return [kind, ...rest.sort(([a], [b]) => (a < b ? -1 : 1)).map(([, value]) => value)].join(':');
}
export const clearingOf = (p: Place | undefined): ClearingId | null =>
  p?.at === 'clearing' ? p.clearing : null;

function facetOf(o: Option, facet: Facet): string {
  switch (facet) {
    case 'action':
      return o.action;
    case 'subject':
      return o.subject ? keyOf(o.subject) : '';
    case 'from':
      return o.from ? keyOf(o.from) : '';
    case 'to':
      return o.to ? keyOf(o.to) : '';
    case 'target':
      return o.target === undefined ? '' : String(o.target);
    case 'card':
      return o.card ?? '';
    case 'id':
      return o.id;
  }
}

const fits = (o: Option, picks: Picks) =>
  FACETS.every((f) => picks[f] === undefined || picks[f] === facetOf(o, f));

function matching(d: Decision, draft: Draft): Option[] {
  return d.options.filter((o) => draft.steps.every((picks) => fits(o, picks)));
}

function choicesFor(options: Option[], facet: Facet): Choice[] {
  const byValue = new Map<string, Option>();
  for (const o of options) if (!byValue.has(facetOf(o, facet))) byValue.set(facetOf(o, facet), o);
  return [...byValue].map(([value, example]) => ({ picks: { [facet]: value }, example }));
}

/** What can be done with a clearing: leave it, enter it, or act in it. */
function choicesAt(d: Decision, clearing: ClearingId): Choice[] {
  const found = new Map<string, Choice>();
  for (const facet of ['from', 'to'] as const) {
    for (const example of d.options) {
      if (clearingOf(example[facet]) !== clearing) continue;
      const picks = { action: example.action, [facet]: `clearing:${clearing}` };
      const key = JSON.stringify(picks);
      if (!found.has(key)) found.set(key, { picks, example });
    }
  }
  return [...found.values()];
}

export function stageOf(d: Decision, draft: Draft): Stage {
  if (draft.decisionId !== d.id) return { at: 'start' };
  if (draft.steps.length === 0) {
    return draft.look
      ? { at: 'look', clearing: draft.look, choices: choicesAt(d, draft.look) }
      : { at: 'start' };
  }
  const left = matching(d, draft);
  const [option] = left;
  if (!option) return { at: 'start' };
  if (left.length > 1) {
    for (const facet of FACETS) {
      const choices = choicesFor(left, facet);
      if (choices.length > 1) return { at: 'choose', facet, choices };
    }
  }
  const { param } = option;
  if (!param) return { at: 'confirm', option };
  if (param.type !== 'count') return { at: 'unsupported', option };
  return { at: 'amount', option, param, value: clamp(draft.amount ?? param.min, param) };
}

const clamp = (n: number, { min, max }: CountParam) => Math.min(max, Math.max(min, Math.round(n)));

/** Can be sent as soon as it's picked, because the control the player pressed already said all of it. */
export const isPlain = (o: Option) =>
  !o.param && o.target === undefined && !(clearingOf(o.from) && clearingOf(o.to));

export interface Chosen {
  optionId: string;
  param?: Json;
}

/** Apply a gesture. When it completes a choice, `chosen` is what to send. */
export function perform(d: Decision, before: Draft, g: Gesture): { draft: Draft; chosen?: Chosen } {
  const draft = before.decisionId === d.id ? before : { ...emptyDraft, decisionId: d.id };
  const stage = stageOf(d, draft);
  switch (g.type) {
    case 'cancel':
      return { draft: emptyDraft };
    case 'back':
      return draft.steps.length === 0
        ? { draft: emptyDraft }
        : { draft: { ...draft, steps: draft.steps.slice(0, -1), amount: null } };
    case 'amount':
      return stage.at === 'amount' ? { draft: { ...draft, amount: clamp(g.value, stage.param) } } : { draft };
    case 'pick': {
      const next = { ...draft, steps: [...draft.steps, g.picks], amount: null };
      const [option, another] = matching(d, next);
      if (!option) return { draft };
      return !another && isPlain(option)
        ? { draft: emptyDraft, chosen: { optionId: option.id } }
        : { draft: next };
    }
    case 'clearing': {
      if (stage.at === 'start' || stage.at === 'look') {
        return { draft: { ...draft, look: draft.look === g.clearing ? null : g.clearing } };
      }
      if (stage.at !== 'choose' || (stage.facet !== 'from' && stage.facet !== 'to')) return { draft };
      const { facet } = stage;
      const choice = stage.choices.find((c) => clearingOf(c.example[facet]) === g.clearing);
      return choice ? perform(d, draft, { type: 'pick', picks: choice.picks }) : { draft };
    }
    case 'confirm':
      if (stage.at === 'confirm') return { draft: emptyDraft, chosen: { optionId: stage.option.id } };
      if (stage.at === 'amount') {
        return { draft: emptyDraft, chosen: { optionId: stage.option.id, param: stage.value } };
      }
      return { draft };
  }
}

export function toIntent(d: Decision, chosen: Chosen): Intent {
  return { decisionId: d.id, ...chosen };
}

/** What the board should point out for the choice in progress. */
export interface Marks {
  legal: ReadonlySet<ClearingId>;
  from: ClearingId | null;
  to: ClearingId | null;
  look: ClearingId | null;
}
export const noMarks: Marks = { legal: new Set(), from: null, to: null, look: null };

export function marksFor(d: Decision, draft: Draft): Marks {
  const stage = stageOf(d, draft);
  if (stage.at === 'start') return noMarks;
  if (stage.at === 'look') return { ...noMarks, look: stage.clearing };
  if (stage.at !== 'choose') {
    return { ...noMarks, from: clearingOf(stage.option.from), to: clearingOf(stage.option.to) };
  }
  const { facet, choices } = stage;
  const places = (f: 'from' | 'to') =>
    choicesFor(matching(d, draft), f).flatMap((c) => clearingOf(c.example[f]) ?? []);
  const only = (f: 'from' | 'to') => {
    const [first, ...others] = places(f);
    return first && others.length === 0 ? first : null;
  };
  const legal =
    facet === 'from' || facet === 'to' ? choices.flatMap((c) => clearingOf(c.example[facet]) ?? []) : [];
  return { legal: new Set(legal), from: only('from'), to: only('to'), look: null };
}
