import {
  applyIntent,
  type ClearingId,
  type GameState,
  type Json,
  type Option,
  type Seat,
  type Session,
  setUp,
  startSession,
  TOY_FACTIONS,
} from '../src/index.ts';

export const newSession = (players = 2, seed = 1) =>
  startSession(setUp(TOY_FACTIONS.slice(0, players), [seed, 2, 3, 4]));

/** A two-player session whose starting position has been rearranged before the first decision. */
export function custom(change: (s: GameState) => void, players = 2, seed = 1): Session {
  const s = setUp(TOY_FACTIONS.slice(0, players), [seed, 2, 3, 4]);
  change(s);
  return startSession(s);
}

export type Warriors = Record<ClearingId, Record<Seat, number>>;
/** Warriors by clearing, and none anywhere else. Supplies are not adjusted. */
export function setWarriors(s: GameState, warriors: Warriors) {
  for (const [at, clearing] of Object.entries(s.board)) clearing.warriors = { ...warriors[at] };
}
export const warriorsOf = (s: GameState): Warriors =>
  Object.fromEntries(Object.entries(s.board).map(([at, { warriors }]) => [at, warriors]));

export function decisionOf(s: Session, seat: Seat) {
  const d = s.state.pending.find((p) => p.seat === seat);
  if (!d) throw new Error(`seat ${seat} has nothing to decide`);
  return d;
}

export function tryAct(s: Session, seat: Seat, optionId: string, param?: Json) {
  return applyIntent(s, seat, {
    decisionId: decisionOf(s, seat).id,
    optionId,
    ...(param === undefined ? {} : { param }),
  });
}

export function act(s: Session, seat: Seat, optionId: string, param?: Json): Session {
  const r = tryAct(s, seat, optionId, param);
  if (!r.ok) throw new Error(r.error);
  return r.session;
}

export function anyParam(o: Option, pick: number): Json | undefined {
  const p = o.param;
  if (!p) return undefined;
  if (p.type === 'count') return p.min + (pick % (p.max - p.min + 1));
  throw new Error('no toy action uses this parameter yet');
}

/** Everybody plays at random, saving and loading before every step. */
export function playRandomly(
  players: number,
  seed: number,
  picks: number[],
  on?: (before: Session, after: Session) => void,
) {
  let s = newSession(players, seed);
  for (const pick of picks) {
    const d = s.state.pending[0];
    if (!d) break;
    const o = d.options[pick % d.options.length];
    if (!o) throw new Error('a decision with no options');
    const next = act(JSON.parse(JSON.stringify(s)), d.seat, o.id, anyParam(o, pick >> 4));
    on?.(s, next);
    s = next;
  }
  return s;
}

export const lastEvents = (s: Session) => {
  const e = s.log.at(-1);
  return e && 'events' in e ? e.events : [];
};
