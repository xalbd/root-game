import { findCard } from '../content/index.ts';
import { copyOf } from './copy.ts';
import type { Intent, Option, Param, PendingDecision } from './decisions.ts';
import type { GameEvent } from './events.ts';
import { evolve } from './evolve.ts';
import { decider, hirelingSeats, moduleOf, seatState } from './hirelings.ts';
import { forget, remembering } from './memory.ts';
import type { Ctx, FrameHandler, Game, Rules } from './module.ts';
import { nextInt, shuffled } from './rng.ts';
import { endTreated } from './treated.ts';
import type { CardId, Frame, GameState, Json, Seat } from './types.ts';

export type StepError = 'stale' | 'not-your-decision' | 'illegal-option' | 'illegal-param';
export type StepResult =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: StepError };

const MAX_FRAMES_PER_STEP = 1000;

function top(s: GameState): Frame {
  const f = s.stack.at(-1);
  if (!f) throw new Error('nothing is in progress');
  return f;
}

/** A game being changed, and where its events go. New decisions belong to `version`. */
interface Run {
  s: GameState;
  events: GameEvent[];
  version: number;
  rules: Rules;
}

function frameOf(s: GameState, d: PendingDecision): Frame {
  const f = s.stack.find((x) => x.id === d.frame);
  if (!f) throw new Error(`the frame that asked ${d.kind} is gone`);
  return f;
}

function context({ s, events, version, rules }: Run, frame: Frame): Ctx {
  const emit = (event: GameEvent) => {
    if (s.winners.length > 0) return;
    const e = toAvailable(toPond(s, toDiscards(s, rules, event)));
    evolve(rules, s, e);
    forget();
    events.push(e);
    if (e.type === 'cardMoved') refillDeck(s, emit);
  };
  return {
    s,
    rules,
    version,
    emit,
    push(kind, step, data = null) {
      s.stack.push({ id: s.nextFrameId++, kind, step, data });
    },
    pop() {
      s.stack = s.stack.filter((f) => f.id !== frame.id);
    },
    goto(step, data) {
      frame.step = step;
      if (data !== undefined) frame.data = data;
    },
    ask(d) {
      // Versions never repeat, so neither do ids.
      const seat = decider(s, d.seat);
      const options = d.options.map((o) => foretold({ s, rules }, seat, o));
      const as = seat === d.seat ? {} : { as: d.seat };
      s.pending.push({ ...d, seat, ...as, options, id: `${version}.${s.pending.length}`, frame: frame.id });
    },
    random(bound) {
      const [n, rng] = nextInt(s.rng, bound);
      s.rng = rng;
      return n;
    },
    shuffle(items) {
      const [order, rng] = shuffled(s.rng, items);
      s.rng = rng;
      return order;
    },
  };
}

/** With what other factions would do because of it. */
function foretold(g: Game, who: Seat, o: Option): Option {
  const consequences = g.s.seats.flatMap(({ faction }, seat) => {
    if (seat === who) return [];
    return g.rules.factions[faction]?.hooks?.foretells?.(g, { seat, card: null }, who, o) ?? [];
  });
  for (const seat of hirelingSeats(g.s)) {
    const { hooks } = moduleOf(g.rules, seatState(g.s, seat));
    const more = hooks?.foretells?.(g, { seat, card: null }, who, o);
    if (more) consequences.push(more);
  }
  return consequences.length > 0 ? { ...o, consequences: [...(o.consequences ?? []), ...consequences] } : o;
}

/** Law 10.2.6. Done here for the same reason as below. What leaves that pile again is discarded for good. */
function toDiscards(s: GameState, rules: Rules, e: GameEvent): GameEvent {
  if (e.type !== 'cardMoved' || e.to.zone !== 'discard' || goesToPond(s, e.card)) return e;
  const { from } = e;
  for (const [seat, { faction }] of s.seats.entries()) {
    const pile = rules.factions[faction]?.takesDiscards;
    if (pile === undefined || (from.zone === 'pile' && from.seat === seat && from.pile === pile)) continue;
    return { ...e, to: { zone: 'pile', seat, pile } };
  }
  return e;
}

/** Law 16.2.3, also instead of the pile of Law 10.2.6. */
const goesToPond = (s: GameState, card: CardId) => s.pond !== undefined && findCard(card)?.suit === 'frog';
function toPond(s: GameState, e: GameEvent): GameEvent {
  return e.type === 'cardMoved' && e.to.zone === 'discard' && goesToPond(s, e.card)
    ? { ...e, to: { zone: 'pond' } }
    : e;
}

/** Law 3.3.3. Done here, so that no rule can put a dominance card in the discard pile by another way. */
function toAvailable(e: GameEvent): GameEvent {
  return e.type === 'cardMoved' &&
    (e.to.zone === 'discard' || e.to.zone === 'pond') &&
    findCard(e.card)?.kind === 'dominance'
    ? { ...e, to: { zone: 'available' } }
    : e;
}

/** Law 2.1: as soon as the deck is empty and there is a discard pile, that becomes the new deck, with the Pond (16.2.3.2). */
function refillDeck(s: GameState, emit: (e: GameEvent) => void) {
  const cards = [...s.discard, ...(s.pond ?? [])];
  if (s.deck.length > 0 || cards.length === 0) return;
  const [order, rng] = shuffled(s.rng, cards);
  s.rng = rng;
  emit({ type: 'deckShuffled', order });
}

function run(r: Run) {
  const { s, rules } = r;
  for (let i = 0; ; i++) {
    if (s.winners.length > 0) {
      s.stack = [];
      s.pending = [];
      return;
    }
    if (s.pending.length > 0) {
      // Caught here, because once saved the question could never be answered.
      for (const p of s.pending) frameOf(s, p);
      return;
    }
    if (i > MAX_FRAMES_PER_STEP) throw new Error(`rules loop in ${top(s).kind}/${top(s).step}`);
    const f = top(s);
    endTreated(s, f);
    forget();
    handler(rules, f).enter(context(r, f), f);
  }
}

function handler(rules: Rules, f: Frame): FrameHandler {
  const h = rules.handlers[f.kind];
  if (!h) throw new Error(`no rules for ${f.kind}`);
  return h;
}

/** Run a freshly set up game to its first decision, which belongs to `version`. */
export function begin(initial: GameState, version: number, rules: Rules) {
  const state = copyOf(initial);
  const events: GameEvent[] = [];
  remembering(state, rules, () => run({ s: state, events, version, rules }));
  return { state, events };
}

/** Answer one decision. Never changes its input. */
export function step(prev: GameState, version: number, seat: Seat, intent: Intent, rules: Rules): StepResult {
  const found = prev.pending.find((p) => p.id === intent.decisionId);
  if (!found) return { ok: false, error: 'stale' };
  if (found.seat !== seat) return { ok: false, error: 'not-your-decision' };
  const option = found.options.find((o) => o.id === intent.optionId);
  if (!option) return { ok: false, error: 'illegal-option' };
  if (!validParam(option.param, intent.param)) return { ok: false, error: 'illegal-param' };

  const state = copyOf(prev);
  const events: GameEvent[] = [];
  state.pending = state.pending.filter((p) => p.id !== found.id);
  const r: Run = { s: state, events, version: version + 1, rules };
  const f = frameOf(state, found);
  const answer = handler(rules, f).answer;
  if (!answer) throw new Error(`${f.kind} asked a question it can't take an answer to`);
  // The rules asked the hireling, whoever has answered for it.
  remembering(state, rules, () => {
    answer(context(r, f), f, { ...found, seat: found.as ?? found.seat }, option, intent.param);
    run(r);
  });
  return { ok: true, state, events };
}

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

export function validParam(spec: Param | undefined, value: Json | undefined): boolean {
  if (!spec) return value === undefined;
  switch (spec.type) {
    case 'count':
      return isCount(value) && value >= spec.min && value <= spec.max;
    case 'subset':
      return (
        Array.isArray(value) &&
        value.length <= spec.size &&
        value.length >= (spec.min ?? spec.size) &&
        new Set(value).size === value.length &&
        value.every((v) => typeof v === 'string' && spec.of.includes(v)) &&
        (spec.atMost ?? []).every(
          ({ count, of }) => value.filter((v) => of.includes(v as string)).length <= count,
        )
      );
    case 'allocate': {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
      let sum = 0;
      for (const [key, n] of Object.entries(value)) {
        const max = Object.hasOwn(spec.max, key) ? spec.max[key] : undefined;
        if (max === undefined || !isCount(n) || n > max) return false;
        sum += n;
      }
      return sum <= spec.total && sum >= (spec.min ?? spec.total);
    }
  }
}
