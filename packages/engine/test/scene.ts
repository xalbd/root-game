import { nextInt, seedRng } from '../src/core/rng.ts';
import { begin, step } from '../src/core/runtime.ts';
import {
  type CardId,
  type ClearingId,
  type Ctx,
  type Decision,
  type FrameHandler,
  type GameEvent,
  type GameState,
  type Json,
  type Rules,
  redactEvent,
  type Seat,
  viewFor,
} from '../src/index.ts';
import { type StubFaction, stubGame, stubRules } from './stubs/index.ts';

/** One rule at a time, on a board the test has arranged. Everybody starts without cards and pieces on the map. */

type Act = (c: Ctx) => void;
let act: Act = () => {};
const lab: FrameHandler = {
  enter(c, f) {
    if (f.step === 'act') {
      c.goto('after');
      return act(c);
    }
    const seat = c.s.turn.seat;
    c.ask({ seat, kind: 'idle', lawRef: '', prompt: '', options: [PASS], unavailable: [] });
  },
  answer: () => {},
};
const PASS = { id: 'pass', action: 'pass', label: 'Pass' };

export const sceneRules: Rules = { ...stubRules, handlers: { ...stubRules.handlers, lab } };

export class Scene {
  state: GameState;
  /** From the latest answer. */
  events: GameEvent[];
  readonly all: GameEvent[];
  #version = 0;

  constructor(factions: StubFaction[], arrange: (s: GameState) => void, run: Act = () => {}) {
    const s = stubGame(factions);
    s.deck.push(...s.hands.flat());
    s.hands = s.hands.map(() => []);
    s.stack = [{ id: 0, kind: 'lab', step: 'act', data: null }];
    arrange(s);
    act = run;
    ({ state: this.state, events: this.events } = begin(s, 0, sceneRules));
    this.all = [...this.events];
  }

  get g() {
    return { s: this.state, rules: sceneRules };
  }
  /** What is asked, as `seat kind`. */
  get asked(): string[] {
    return this.state.pending.map((p) => `${p.seat} ${p.kind}`);
  }
  decision(seat?: Seat): Decision {
    const d = this.state.pending.find((p) => seat === undefined || p.seat === seat);
    if (!d) throw new Error(`seat ${seat} has nothing to decide`);
    return d;
  }
  options(seat?: Seat): string[] {
    return this.decision(seat).options.map((o) => o.id);
  }
  answer(optionId: string, param?: Json, seat?: Seat): this {
    const d = this.decision(seat);
    const intent = { decisionId: d.id, optionId, ...(param === undefined ? {} : { param }) };
    const saved = JSON.parse(JSON.stringify(this.state)) as GameState;
    const r = step(saved, this.#version++, d.seat, intent, sceneRules);
    if (!r.ok) throw new Error(`${r.error}: ${optionId} is not among ${this.options(seat)}`);
    this.state = r.state;
    this.events = r.events;
    this.all.push(...r.events);
    return this;
  }
  /** Everything one viewer is sent, as text. */
  sentTo(viewer: Seat | null): string {
    const events = this.events.map((e) => redactEvent(this.state, e, viewer, sceneRules));
    return JSON.stringify([viewFor(this.state, viewer, sceneRules), events]);
  }
  view = (viewer: Seat | null) => viewFor(this.state, viewer, sceneRules);
  find<T extends GameEvent['type']>(type: T): Extract<GameEvent, { type: T }>[] {
    return this.all.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  }
  /** The order in which these kinds of events happened. */
  order(...types: GameEvent['type'][]): GameEvent['type'][] {
    return this.all.map((e) => e.type).filter((t) => types.includes(t));
  }
}

/** Puts pieces on the map from the supply, without any rule. */
export function put(s: GameState, seat: Seat, name: string, at: ClearingId, count = 1) {
  const st = s.seats[seat];
  const c = s.board[at];
  const kind = stubRules.factions[st?.faction ?? '']?.pieces[name]?.kind;
  if (!st || !c || !kind) throw new Error(`can't put ${name} in ${at}`);
  if (kind === 'pawn') {
    s.pawns[seat] = { at: 'clearing', clearing: at };
    return;
  }
  st.supply[name] = (st.supply[name] ?? 0) - count;
  if (kind === 'warrior') c.warriors[seat] = (c.warriors[seat] ?? 0) + count;
  else {
    const list = kind === 'building' ? c.buildings : c.tokens;
    for (let i = 0; i < count; i++) list.push({ seat, name });
  }
}

/** Takes cards out of the deck. */
export function pull(s: GameState, cards: CardId[]): CardId[] {
  for (const card of cards) {
    const i = s.deck.indexOf(card);
    if (i < 0) throw new Error(`${card} is not in the deck`);
    s.deck.splice(i, 1);
  }
  return cards;
}
export const deal = (s: GameState, seat: Seat, ...cards: CardId[]) => s.hands[seat]?.push(...pull(s, cards));
/** A card in the play area, as if it had been crafted. */
export const craftFor = (s: GameState, seat: Seat, ...cards: CardId[]) =>
  s.seats[seat]?.play.push(...pull(s, cards));
export function equip(s: GameState, seat: Seat, ...items: string[]) {
  s.seats[seat]?.items.push(
    ...items.map((name) => ({
      id: name,
      item: name.replace(/\d$/, '') as 'sword',
      exhausted: false,
      damaged: false,
    })),
  );
}

/** Makes the next roll come out like this. */
export function loadDice(s: GameState, first: number, second: number) {
  for (let seed = 1; seed < 1000; seed++) {
    const start = seedRng([seed, 7, 7, 7]);
    const [a, next] = nextInt(start, 4);
    const [b] = nextInt(next, 4);
    if (a === first && b === second) {
      s.rng = start;
      return;
    }
  }
  throw new Error(`no seed rolls ${first} and ${second}`);
}
