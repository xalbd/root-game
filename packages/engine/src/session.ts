import { seedRng, shuffled } from './core/rng.ts';
import { begin, type StepError, step } from './core/runtime.ts';
import type { GameEvent, GameState, Intent, RngState, Seat } from './core/types.ts';
import { rules } from './game.ts';

/** The game as it stood before `seat` acted at `version`. */
export interface Snapshot {
  version: number;
  seat: Seat;
  /** The action revealed something: dice, or a card nobody chose to show. */
  barrier: boolean;
  before: GameState;
}

export type LogEntry =
  | { type: 'start'; version: number; events: GameEvent[] }
  | { type: 'step'; version: number; seat: Seat; events: GameEvent[] }
  /** Actions after `toVersion` were taken back. They stay in the log, marked by this entry. */
  | { type: 'undo'; version: number; seat: Seat; toVersion: number; agreed: boolean }
  /** `seat` is played from a new device, as `by` confirmed. Not part of the game: the version stays the same. */
  | { type: 'rejoin'; version: number; seat: Seat; by: Seat };

export interface UndoRequest {
  id: number;
  by: Seat;
  /** The snapshot to return to. */
  toVersion: number;
  approvals: Seat[];
  expiresAt: number;
}

/** A game plus its history. Pure data: the server stores it, the functions below change it. */
export interface Session {
  /** Rises with every change, including undo, so an old message can never match. */
  version: number;
  state: GameState;
  history: Snapshot[];
  log: LogEntry[];
  undo: UndoRequest | null;
  /** Request ids are never reused, so a late answer can't count towards a different request. */
  nextUndoId: number;
}

export type SessionError = StepError | 'nothing-to-undo' | 'no-request' | 'request-open' | 'game-over';
export type SessionResult = { ok: true; session: Session } | { ok: false; error: SessionError };

export const MAX_HISTORY = 40;
export const UNDO_EXPIRY_MS = 24 * 60 * 60 * 1000;

export function startSession(setup: GameState): Session {
  const { state, events } = begin(setup, 0, rules);
  return {
    version: 0,
    state,
    history: [],
    log: [{ type: 'start', version: 0, events }],
    undo: null,
    nextUndoId: 1,
  };
}

const isBarrier = (e: GameEvent) =>
  e.type === 'diceRolled' || e.type === 'deckShuffled' || (e.type === 'cardMoved' && e.from.zone === 'deck');

export function applyIntent(s: Session, seat: Seat, intent: Intent): SessionResult {
  if (s.state.winners.length > 0) return { ok: false, error: 'game-over' };
  const r = step(s.state, s.version, seat, intent, rules);
  if (!r.ok) return r;
  const version = s.version + 1;
  const snapshot: Snapshot = {
    version: s.version,
    seat,
    barrier: r.events.some(isBarrier),
    before: s.state,
  };
  return {
    ok: true,
    session: {
      ...s,
      version,
      state: r.state,
      history: [...s.history, snapshot].slice(-MAX_HISTORY),
      log: [...s.log, { type: 'step', version, seat, events: r.events }],
      undo: null, // playing on withdraws any open request
    },
  };
}

export const logRejoin = (s: Session, seat: Seat, by: Seat): Session => ({
  ...s,
  log: [...s.log, { type: 'rejoin', version: s.version, seat, by }],
});

export type UndoStatus = { mode: 'none' } | { mode: 'free' | 'ask'; toVersion: number };

/** What pressing Undo would do for this player: take back their own latest action and everything after it. */
export function undoStatus(s: Session, seat: Seat): UndoStatus {
  if (s.state.winners.length > 0) return { mode: 'none' };
  const i = s.history.findLastIndex((h) => h.seat === seat);
  const target = s.history[i];
  if (!target) return { mode: 'none' };
  const free = s.history.slice(i).every((h) => h.seat === seat && !h.barrier);
  return { mode: free ? 'free' : 'ask', toVersion: target.version };
}

export function openRequest(s: Session, now: number): UndoRequest | null {
  return s.undo && s.undo.expiresAt > now ? s.undo : null;
}

/** `entropy` must be fresh randomness from the host. It is used only if the undo crosses a barrier. */
export function requestUndo(s: Session, seat: Seat, now: number, entropy: RngState): SessionResult {
  if (openRequest(s, now)) return { ok: false, error: 'request-open' };
  const status = undoStatus(s, seat);
  if (status.mode === 'none') return { ok: false, error: 'nothing-to-undo' };
  if (status.mode === 'free') return rewind(s, seat, status.toVersion, null);
  const undo = {
    id: s.nextUndoId,
    by: seat,
    toVersion: status.toVersion,
    approvals: [],
    expiresAt: now + UNDO_EXPIRY_MS,
  };
  return settle({ ...s, undo, nextUndoId: s.nextUndoId + 1 }, entropy);
}

export function answerUndo(
  s: Session,
  seat: Seat,
  requestId: number,
  approve: boolean,
  now: number,
  entropy: RngState,
): SessionResult {
  const undo = openRequest(s, now);
  if (!undo || undo.id !== requestId) return { ok: false, error: 'no-request' };
  // The player who asked may withdraw, but has no vote.
  if (!approve) return { ok: true, session: { ...s, undo: null } };
  if (undo.by === seat || undo.approvals.includes(seat)) return { ok: false, error: 'no-request' };
  return settle({ ...s, undo: { ...undo, approvals: [...undo.approvals, seat] } }, entropy);
}

function settle(s: Session, entropy: RngState): SessionResult {
  if (!s.undo || s.undo.approvals.length < s.state.seats.length - 1) return { ok: true, session: s };
  return rewind(s, s.undo.by, s.undo.toVersion, entropy);
}

function rewind(s: Session, seat: Seat, toVersion: number, entropy: RngState | null): SessionResult {
  const i = s.history.findIndex((h) => h.version === toVersion);
  const target = s.history[i];
  if (!target) return { ok: false, error: 'nothing-to-undo' };
  const version = s.version + 1;
  const state = structuredClone(target.before);
  if (entropy) {
    // Players have seen dice or cards. Randomise again, so that nobody can use what they learned.
    const [deck, rng] = shuffled(seedRng(entropy), state.deck);
    state.deck = deck;
    state.rng = rng;
  }
  // New ids, so an answer to the old question can't be replayed against the restored one.
  state.pending = state.pending.map((p, n) => ({ ...p, id: `${version}.${n}` }));
  return {
    ok: true,
    session: {
      ...s,
      version,
      state,
      history: s.history.slice(0, i),
      log: [...s.log, { type: 'undo', version, seat, toVersion, agreed: entropy !== null }],
      undo: null,
    },
  };
}
