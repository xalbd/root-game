import type {
  Column,
  EyrieEvent,
  EyrieSummary,
  FactionId,
  GameState,
  Leader,
  Phase,
} from '../../src/index.ts';
import { pull, Scene } from '../scene.ts';

/** The Eyrie are seat 0, and it's their turn, from the start of this phase. */
export function eyrieIn(
  phase: Phase,
  arrange: (s: GameState) => void,
  factions: FactionId[] = ['eyrie', 'cats'],
): Scene {
  return new Scene(factions, (s) => {
    lead(s, 'builder');
    arrange(s);
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
  });
}

export function lead(s: GameState, leader: Leader, faceDown: Leader[] = []) {
  Object.assign(s.seats[0]?.own as object, { leader, faceDown });
}
export const order = (s: GameState, column: Column, ...cards: string[]) =>
  s.seats[0]?.piles[column]?.push(...pull(s, cards));

export function setScore(s: GameState, points: number, seat = 0) {
  const st = s.seats[seat];
  if (st) st.score = points;
}
/** Leaves this many in the supply. The others are out of the game. */
export function leave(s: GameState, name: string, count: number, seat = 0) {
  const st = s.seats[seat];
  if (st) st.supply[name] = count;
}

export const summaryOf = (s: Scene, viewer: number | null = null) =>
  s.view(viewer).seats[0]?.summary as EyrieSummary;
export const said = (s: Scene): EyrieEvent[] =>
  s.find('faction').flatMap((e) => (e.seat === 0 ? [e.event as EyrieEvent] : []));
/** Options that lead to turmoil. */
export const doomed = (s: Scene): string[] =>
  s
    .decision(0)
    .options.filter((o) => o.causesTurmoil)
    .map((o) => o.id);
export const reasons = (s: Scene): string[] =>
  s.decision(0).unavailable.map((u) => `${u.lawRef} ${u.reason}`);
export const warriors = (s: Scene, at: string, seat = 0): number => s.state.board[at]?.warriors[seat] ?? 0;
export const roosts = (s: Scene): string[] =>
  Object.entries(s.state.board).flatMap(([at, c]) =>
    c.buildings.filter((b) => b.name === 'roost').map(() => at),
  );
export const pointsScored = (s: Scene, seat = 0) =>
  s.find('scored').flatMap((e) => (e.seat === seat ? [`${e.points} ${e.reason}`] : []));
