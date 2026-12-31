import { anyParam } from '../src/bot/choices.ts';
import { frogCards } from '../src/content/frogCards.ts';
import { quests } from '../src/content/quests.ts';
import { remember } from '../src/core/memory.ts';
import { begin, step } from '../src/core/runtime.ts';
import {
  type CardId,
  type GameEvent,
  type GameState,
  type Json,
  mapFor,
  type Option,
  type Param,
  type Rules,
  redactEvent,
  type Seat,
  viewFor,
} from '../src/index.ts';

declare const performance: { now(): number };

/* Random players, and what must hold after every step whatever the factions are. */

/** More than any game takes. One that isn't over by then is stuck. */
export const MAX_STEPS = 4000;

/** A small generator for choices, apart from the game's own. */
export function dice(seed: number) {
  let x = seed >>> 0 || 1;
  return (bound: number) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % bound;
  };
}
type Pick = ReturnType<typeof dice>;

export const randomParam = (p: Param | undefined, pick: Pick): Json | undefined =>
  p?.type === 'count' ? p.min + pick(p.max - p.min + 1) : anyParam(p, pick);

/** First the kind of action, then one of its options. Otherwise moves would drown out everything else. */
export function randomOption(options: Option[], pick: Pick): Option {
  const actions = [...new Set(options.map((o) => o.action))];
  const action = actions[pick(actions.length)];
  const same = options.filter((o) => o.action === action);
  return same[pick(same.length)] as Option;
}

export interface BotGame {
  state: GameState;
  steps: number;
  ms: number;
  kinds: Set<string>;
  events: Set<string>;
}

/** Plays until somebody wins. Throws with the seed in the message as soon as something doesn't hold. */
export function playBots(
  rules: Rules,
  start: GameState,
  seed: number,
  maxSteps: number,
  {
    check = true,
    on,
    prefer,
  }: {
    check?: boolean;
    on?: (s: GameState, events: GameEvent[], step: number) => void;
    /** The id of an option to take whenever it is there. */
    prefer?: string;
  } = {},
): BotGame {
  const pick = dice(seed);
  const kinds = new Set<string>();
  const seen = new Set<string>();
  // Every answer that the rules remember is worked out again and compared.
  remember(check ? 'checked' : 'on');
  const first = begin(start, 0, rules);
  const totals = check ? countAll(first.state) : null;
  const items = new Set(first.state.items.map((i) => i.id));
  let { state, events } = first;
  let steps = 0;
  let ms = 0;
  try {
    for (;;) {
      for (const e of events) seen.add(e.type);
      for (const d of state.pending) kinds.add(d.kind);
      if (check) {
        checkCounts(rules, state, totals as Totals, events, items);
        checkSecrets(rules, state, events);
        checkOptions(state);
        checkRefusals(state);
        state = saved(state);
      }
      on?.(state, events, steps);
      if (state.winners.length > 0) break;
      if (state.pending.length === 0) throw new Error('nobody has anything to decide');
      if (steps === maxSteps) throw new Error('the game does not end');
      const d = state.pending[pick(state.pending.length)] as GameState['pending'][number];
      const o = d.options.find((x) => x.id === prefer) ?? randomOption(d.options, pick);
      const param = randomParam(o.param, pick);
      const intent = { decisionId: d.id, optionId: o.id, ...(param === undefined ? {} : { param }) };
      const before = performance.now();
      const r = step(state, steps, d.seat, intent, rules);
      ms += performance.now() - before;
      if (!r.ok) throw new Error(`${d.kind} refused ${o.id}: ${r.error}`);
      ({ state, events } = r);
      steps++;
    }
  } catch (cause) {
    const { factions } = state.setup;
    const why = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`seed ${seed}, ${factions.join('+')}, step ${steps}: ${why}`, { cause });
  } finally {
    remember('on');
  }
  return { state, steps, ms, kinds, events: seen };
}

const saved = (s: GameState): GameState => {
  const text = JSON.stringify(s);
  const back = JSON.parse(text) as GameState;
  if (JSON.stringify(back) !== text) throw new Error('the state changes when it is saved');
  return back;
};

interface Totals {
  cards: string;
  pieces: string;
}
/** They only come into the game during setup. */
const QUESTS = new Set(quests.map((q) => q.id));
const FROGS = new Set(frogCards.map((x) => x.id));
const allCards = (s: GameState): CardId[] =>
  [
    ...s.deck,
    ...s.discard,
    ...(s.pond ?? []),
    ...s.available,
    ...(s.market ?? []).map((x) => x.card),
    ...s.hands.flat(),
    ...s.seats.flatMap((p) => [...p.play, ...Object.values(p.piles).flat()]),
    ...(s.hirelings ?? []).flatMap((h) => Object.values(h.state.piles).flat()),
  ].filter((id) => !id.startsWith('quest') && !QUESTS.has(id) && !FROGS.has(id));
/** Per seat and name, wherever they are. */
function allPieces(s: GameState): Record<string, number> {
  const n: Record<string, number> = {};
  const add = (seat: Seat, name: string, count: number) => {
    const key = `${seat} ${name}`;
    n[key] = (n[key] ?? 0) + count;
  };
  [...s.seats, ...(s.hirelings ?? []).map((h) => h.state)].forEach((p, seat) => {
    for (const [name, count] of Object.entries(p.supply)) add(seat, name, count);
    // Counted among the warriors of its clearing.
    for (const name of Object.keys(p.champions ?? {})) {
      add(seat, name, 1);
      add(seat, 'warrior', -1);
    }
    if (p.boxed > 0) add(seat, 'warrior', p.boxed);
    for (const kept of Object.values(p.boxes ?? {}))
      for (const [owner, count] of Object.entries(kept)) add(Number(owner), 'warrior', count);
  });
  for (const { warriors, buildings, tokens } of Object.values(s.board)) {
    for (const [seat, count] of Object.entries(warriors)) add(Number(seat), 'warrior', count);
    for (const p of [...buildings, ...tokens]) add(p.seat, p.name, 1);
  }
  for (const here of Object.values(s.camps ?? {}))
    for (const [seat, count] of Object.entries(here)) add(Number(seat), 'warrior', count);
  for (const p of Object.values(s.forests ?? {}).flat()) add(p.seat, p.name, 1);
  return n;
}
const written = (n: Record<string, number>) =>
  JSON.stringify(Object.fromEntries(Object.entries(n).toSorted()));
const countAll = (s: GameState): Totals => ({
  cards: allCards(s).toSorted().join(),
  pieces: written(allPieces(s)),
});
const allItems = (s: GameState) => [
  ...s.items,
  ...s.seats.flatMap((p) => p.items),
  ...(s.hirelings ?? []).flatMap((h) => h.state.items),
  ...Object.values(s.board).flatMap((c) => c.ruin?.items ?? []),
];

function checkCounts(rules: Rules, s: GameState, totals: Totals, events: GameEvent[], items: Set<string>) {
  for (const e of events) {
    if (e.type === 'factionDrafted') {
      const pieces = JSON.parse(totals.pieces) as Record<string, number>;
      for (const [name, { kind, count }] of Object.entries(rules.factions[e.faction]?.pieces ?? {}))
        if (kind !== 'pawn') pieces[`${e.seat} ${name}`] = count;
      totals.pieces = written(pieces);
    }
    if (e.type !== 'piecesRemoved') continue;
    for (const { seat, name, count } of e.pieces) {
      if (!rules.factions[s.setup.factions[seat] ?? '']?.pieces[name]?.leavesForGood) continue;
      const pieces = JSON.parse(totals.pieces) as Record<string, number>;
      pieces[`${seat} ${name}`] = (pieces[`${seat} ${name}`] ?? 0) - count;
      totals.pieces = JSON.stringify(pieces);
    }
  }
  const now = countAll(s);
  if (now.cards !== totals.cards) throw new Error('cards appeared or vanished');
  const all = [
    s.deck,
    s.pond ?? [],
    s.available,
    (s.market ?? []).map((x) => x.card),
    ...s.hands,
    ...s.seats.flatMap((p) => [p.play, ...Object.values(p.piles)]),
  ];
  const frogs = all.flat().filter((id) => FROGS.has(id));
  const expected = s.pond ? FROGS.size - (s.seats.length > 2 ? 0 : 1) : 0;
  if (frogs.length !== expected || new Set(frogs).size !== expected)
    throw new Error('frogs appeared or vanished');
  if (s.discard.some((id) => FROGS.has(id))) throw new Error('a frog is in the discard pile');
  if (now.pieces !== totals.pieces) throw new Error(`pieces changed: ${totals.pieces} became ${now.pieces}`);
  for (const e of events) {
    if (e.type === 'ruinsFilled') for (const i of Object.values(e.items).flat()) items.add(i.id);
    if (e.type === 'clearingScorched') items.delete(e.item);
    if (e.type !== 'itemMoved') continue;
    if (e.from.zone === 'box') items.add(e.item.id);
    if (e.to.zone === 'box') items.delete(e.item.id);
  }
  const have = allItems(s).map((i) => i.id);
  if (have.toSorted().join() !== [...items].toSorted().join()) throw new Error('items appeared or vanished');
  for (const [at, c] of Object.entries(s.board)) {
    if (Object.values(c.warriors).some((n) => n <= 0)) throw new Error(`empty stack in ${at}`);
    const slots = mapFor(s.setup.map, s.terrain).clearings.find((x) => x.id === at)?.slots ?? 0;
    if (c.buildings.length + (c.ruin ? 1 : 0) > slots) throw new Error(`too many buildings in ${at}`);
  }
  if ([...s.discard, ...s.deck].some((id) => id.startsWith('dominance') && s.discard.includes(id))) {
    throw new Error('a dominance card is in the discard pile');
  }
}

/** Every clearing is either offered or refused, and never both. */
function checkRefusals(s: GameState) {
  const clearing = (p: Option['to']) => (p?.at === 'clearing' ? p.clearing : undefined);
  const clearings = mapFor(s.setup.map, s.terrain).clearings.map((c) => c.id);
  for (const { refused = [], options, kind } of s.pending) {
    for (const [what, all] of Map.groupBy(refused, (r) => `${r.action} ${r.piece ?? ''}`)) {
      const [action, piece] = what.split(' ');
      const offered = options.filter(
        (o) =>
          o.action === action &&
          (!piece || (o.subject?.type === 'piece' ? o.subject.name : o.subject?.type) === piece),
      );
      // About pieces that stay where they are, not about places to go (Law 15.5.2.3.1).
      if (piece && all.every((r) => r.from && !r.at)) {
        const both = offered.find((o) => all.some((r) => r.from === clearing(o.from)));
        if (both) throw new Error(`${kind}: ${both.id} is offered and refused`);
        continue;
      }
      for (const from of piece ? [undefined] : clearings) {
        const open = new Set(
          offered.filter((o) => piece || clearing(o.from) === from).map((o) => clearing(o.to)),
        );
        const own = all.filter((r) => r.from === from);
        const isStuck = own.some((r) => !r.at);
        if (from && isStuck !== (open.size === 0))
          throw new Error(`${kind}: ${what} from ${from} is unclear`);
        for (const at of clearings) {
          const isRefused = own.some((r) => r.at === at);
          if (isRefused && open.has(at)) throw new Error(`${kind}: ${what} at ${at} is offered and refused`);
          if (piece && !isRefused && !open.has(at))
            throw new Error(`${kind}: no reason for ${what} at ${at}`);
        }
      }
    }
  }
}

/** Nobody may be sent a card, an item or any randomness that they can't know about. */
export function checkSecrets(rules: Rules, s: GameState, events: GameEvent[]) {
  for (const viewer of [null, ...s.seats.keys()]) {
    const wire = JSON.stringify([
      viewFor(s, viewer, rules),
      events.map((e) => redactEvent(s, e, viewer, rules)),
    ]);
    const told = toldBy(rules, s, events, viewer);
    const hidden = [
      ...s.deck,
      ...(s.market ?? []).filter((x) => x.by === null || x.by !== viewer).map((x) => x.card),
      ...s.hands.flatMap((hand, seat) => (seat === viewer || hasOpenHand(rules, s, seat) ? [] : hand)),
      ...s.seats.flatMap((p, seat) =>
        Object.entries(p.piles).flatMap(([name, cards]) => {
          const visibility = rules.factions[p.faction]?.piles?.[name];
          return visibility === 'all' || (visibility === 'owner' && seat === viewer) ? [] : cards;
        }),
      ),
      ...Object.values(s.board).flatMap((c) =>
        viewer !== null && c.ruin?.seenBy?.includes(viewer) ? [] : (c.ruin?.items.map((i) => i.id) ?? []),
      ),
    ];
    // Also finds ids inside the ids of options.
    for (const id of hidden) {
      if (!told.has(id) && wire.includes(id)) throw new Error(`${viewer} is sent ${id}`);
    }
    if (/"(rng|stack|deck|hands|order)":/.test(wire)) throw new Error(`${viewer} is sent internals`);
  }
}
const hasOpenHand = (rules: Rules, s: GameState, seat: Seat): boolean =>
  rules.factions[s.setup.factions[seat] ?? '']?.openHand === true;

/** Cards this viewer has just seen pass, wherever they are now. */
function toldBy(rules: Rules, s: GameState, events: GameEvent[], viewer: Seat | null): Set<string> {
  const told = new Set<string>();
  const sees = (z: { zone: string; seat?: Seat; pile?: string }) => {
    if (z.zone === 'deck') return false;
    if (z.zone === 'hand') return z.seat === viewer || hasOpenHand(rules, s, z.seat ?? -1);
    if (z.zone !== 'pile') return true;
    const visibility = rules.factions[s.setup.factions[z.seat ?? -1] ?? '']?.piles?.[z.pile ?? ''];
    return visibility === 'all' || (visibility === 'owner' && z.seat === viewer);
  };
  for (const e of events) {
    if (e.type === 'cardMoved' && (sees(e.from) || sees(e.to))) told.add(e.card);
    // The list, not where any of them is (Law 16.3.4).
    if (e.type === 'pondOpened') for (const x of e.cards) told.add(x);
    if (e.type === 'faction' && e.seat === viewer) for (const x of cardsNamedIn(e.event)) told.add(x);
    if (e.type === 'marketSwapped' && sees({ zone: 'hand', seat: e.seat })) told.add(e.gives).add(e.takes);
    if (e.type === 'handShown' && (e.to === viewer || sees({ zone: 'hand', seat: e.seat })))
      for (const x of e.cards) told.add(x);
  }
  return told;
}

const cardsNamedIn = (x: Json): string[] =>
  typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(cardsNamedIn) : [];

function checkOptions(s: GameState) {
  for (const d of s.pending) {
    if (d.options.length === 0) throw new Error(`${d.kind} has no options`);
    if (new Set(d.options.map((o) => o.id)).size < d.options.length)
      throw new Error(
        `${d.kind} repeats an id: ${d.options.map((o) => o.id).filter((x, i, all) => all.indexOf(x) !== i)}`,
      );
    if (d.options.some((o) => o.id.length > 200)) throw new Error(`${d.kind} has an id that is too long`);
  }
}
