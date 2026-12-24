import { moduleOf, seatState } from '../src/core/hirelings.ts';
import { nextInt, seedRng } from '../src/core/rng.ts';
import { begin, step } from '../src/core/runtime.ts';
import {
  type CardId,
  type ClearingId,
  type Ctx,
  type Decision,
  type FactionId,
  type ForestId,
  type FrameHandler,
  type GameEvent,
  type GameState,
  type HirelingId,
  type Json,
  type Rules,
  redactEvent,
  type Seat,
  STANDARD,
  viewFor,
} from '../src/index.ts';
import { seatFor } from '../src/rules/setup.ts';
import { autumnGame, realCardRules, stubGame, stubRules } from './stubs/index.ts';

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

const withLab = (rules: Rules): Rules => ({ ...rules, handlers: { ...rules.handlers, lab } });
export const sceneRules = withLab(stubRules);
/** Where a scene takes place: the small map with made-up cards, unless you say otherwise. */
export interface World {
  rules: Rules;
  game: (factions: FactionId[]) => GameState;
}
const stubWorld: World = { rules: sceneRules, game: stubGame };
/** The Autumn map with the base deck and the effects of the app. */
export const autumnWorld: World = { rules: withLab(realCardRules), game: autumnGame };

/** The same with another deck. */
const worldWith = (deck: string): World => ({
  rules: autumnWorld.rules,
  game: (factions) => autumnGame(factions, 1, { ...STANDARD, deck }),
});
export const exilesWorld = worldWith('exiles');
export const squiresWorld = worldWith('squires');

export class Scene {
  state: GameState;
  /** From the latest answer. */
  events: GameEvent[];
  readonly all: GameEvent[];
  readonly #rules: Rules;
  #version = 0;

  constructor(
    factions: FactionId[],
    arrange: (s: GameState) => void,
    run: Act = () => {},
    { rules, game }: World = stubWorld,
  ) {
    this.#rules = rules;
    const s = game(factions);
    s.deck.push(...s.hands.flat());
    s.hands = s.hands.map(() => []);
    s.stack = [{ id: 0, kind: 'lab', step: 'act', data: null }];
    arrange(s);
    act = run;
    ({ state: this.state, events: this.events } = begin(s, 0, this.#rules));
    this.all = [...this.events];
  }

  get g() {
    return { s: this.state, rules: this.#rules };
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
    const r = step(saved, this.#version++, d.seat, intent, this.#rules);
    if (!r.ok) throw new Error(`${r.error}: ${optionId} is not among ${this.options(seat)}`);
    this.state = r.state;
    this.events = r.events;
    this.all.push(...r.events);
    return this;
  }
  /** Everything one viewer is sent, as text. */
  sentTo(viewer: Seat | null): string {
    const events = this.events.map((e) => redactEvent(this.state, e, viewer, this.#rules));
    return JSON.stringify([viewFor(this.state, viewer, this.#rules), events]);
  }
  view = (viewer: Seat | null) => viewFor(this.state, viewer, this.#rules);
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
  const st = seatState(s, seat);
  const c = s.board[at];
  const { pieces, champions } = moduleOf(realCardRules, st);
  const kind = pieces[name]?.kind;
  if (!c || !kind) throw new Error(`can't put ${name} in ${at}`);
  if (kind === 'pawn') {
    s.pawns[seat] = { at: 'clearing', clearing: at };
    return;
  }
  st.supply[name] = (st.supply[name] ?? 0) - count;
  if (champions?.names.includes(name))
    st.champions = { ...st.champions, [name]: { at: 'clearing', clearing: at } };
  if (kind === 'warrior') c.warriors[seat] = (c.warriors[seat] ?? 0) + count;
  else {
    const list = kind === 'building' ? c.buildings : c.tokens;
    for (let i = 0; i < count; i++) list.push({ seat, name });
  }
}

/** Puts a hireling into play, with nothing on the map. Returns its seat. */
export function hire(s: GameState, id: HirelingId, controller: Seat | null, left = 2): Seat {
  const module = realCardRules.hirelings[id];
  if (!module) throw new Error(`no hireling ${id}`);
  s.hiring ??= { markers: [4, 8, 12], earned: {} };
  s.hirelings ??= [];
  s.hirelings.push({ id, controller, left, since: 0, state: seatFor(module) });
  return s.seats.length + s.hirelings.length - 1;
}

/** Puts warriors in a forest, without any rule. */
export function camp(s: GameState, seat: Seat, name: string, forest: ForestId, count = 1) {
  const st = s.seats[seat];
  if (!st) throw new Error(`no seat ${seat}`);
  st.supply[name] = (st.supply[name] ?? 0) - count;
  if (name !== 'warrior') st.champions = { ...st.champions, [name]: { at: 'forest', forest } };
  s.camps ??= {};
  s.camps[forest] ??= {};
  const here = s.camps[forest] as Record<Seat, number>;
  here[seat] = (here[seat] ?? 0) + count;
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
