import { evolve } from './evolve.ts';
import { nextInt, shuffled } from './rng.ts';
import type {
  Decision,
  Frame,
  GameEvent,
  GameState,
  Intent,
  Json,
  Option,
  Param,
  PendingDecision,
  Seat,
} from './types.ts';

/** The only way rules may change the game. Belongs to one frame, the one that is running or being answered. */
export interface Ctx {
  readonly s: GameState;
  /** Apply an event and record it. Ignored once somebody has won, since winning is immediate (Law 3.1). */
  emit(e: GameEvent): void;
  /** Score simultaneously, then check for a win. */
  score(entries: { seat: Seat; points: number; reason: string }[]): void;
  /** Start a nested rule on top of everything else. This frame resumes when it pops. */
  push(kind: string, step: string, data?: Json): void;
  /** End this frame. */
  pop(): void;
  /** Change this frame's step, even if others are now above it. */
  goto(step: string, data?: Json): void;
  ask(d: Omit<Decision, 'id'>): void;
  rollDie(): number;
  draw(seat: Seat): void;
}

export interface FrameHandler {
  /** Run until something is asked, pushed, popped or moved to another step. */
  enter(c: Ctx, f: Frame): void;
  answer?(c: Ctx, f: Frame, d: Decision, o: Option, param: Json | undefined): void;
}
export type Handlers = Record<string, FrameHandler>;

export interface Rules {
  handlers: Handlers;
  targetScore: number;
}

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
  const emit = (e: GameEvent) => {
    if (s.winners.length > 0) return;
    evolve(s, e);
    events.push(e);
    if (e.type === 'cardMoved') refillDeck(s, emit);
  };
  return {
    s,
    emit,
    score(entries) {
      for (const e of entries) if (e.points !== 0) emit({ type: 'scored', ...e });
      // Law 3.1.1: on a simultaneous finish, closest clockwise to the current player wins, current player first.
      const n = s.seats.length;
      for (let i = 0; i < n; i++) {
        const seat = (s.turn.seat + i) % n;
        if ((s.seats[seat]?.score ?? 0) >= rules.targetScore) {
          emit({ type: 'gameWon', winners: [seat] });
          return;
        }
      }
    },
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
      s.pending.push({ ...d, id: `${version}.${s.pending.length}`, frame: frame.id });
    },
    rollDie() {
      const [n, rng] = nextInt(s.rng, 4);
      s.rng = rng;
      return n;
    },
    draw(seat) {
      const card = s.deck.at(-1);
      if (card === undefined) return;
      emit({ type: 'cardMoved', card, from: { zone: 'deck' }, to: { zone: 'hand', seat } });
    },
  };
}

/** Law 2.1: as soon as the deck is empty and there is a discard pile, that becomes the new deck. */
function refillDeck(s: GameState, emit: (e: GameEvent) => void) {
  if (s.deck.length > 0 || s.discard.length === 0) return;
  const [order, rng] = shuffled(s.rng, s.discard);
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
  const state = structuredClone(initial);
  const events: GameEvent[] = [];
  run({ s: state, events, version, rules });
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

  const state = structuredClone(prev);
  const events: GameEvent[] = [];
  state.pending = state.pending.filter((p) => p.id !== found.id);
  const r: Run = { s: state, events, version: version + 1, rules };
  const f = frameOf(state, found);
  const answer = handler(rules, f).answer;
  if (!answer) throw new Error(`${f.kind} asked a question it can't take an answer to`);
  answer(context(r, f), f, found, option, intent.param);
  run(r);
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
        value.length === spec.size &&
        new Set(value).size === value.length &&
        value.every((v) => typeof v === 'string' && spec.of.includes(v))
      );
    case 'allocate': {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
      let sum = 0;
      for (const [key, n] of Object.entries(value)) {
        const max = Object.hasOwn(spec.max, key) ? spec.max[key] : undefined;
        if (max === undefined || !isCount(n) || n > max) return false;
        sum += n;
      }
      return sum === spec.total;
    }
  }
}
