import type { FactionEvent } from '../../core/events.ts';
import type { Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { PER_PLOT, PLOTS, type Plot } from './board.ts';

/** `placed` counts plots placed in that turn (Law 13.5.2). */
export type Own = {
  plots: Record<ClearingId, { plot: Plot; isUp: boolean }>;
  placed: { turn: number; count: number };
};
/** `plot` is null for whoever may not know it. */
export type CorvidEvent =
  | { type: 'plotted'; at: ClearingId; plot: Plot | null; turn: number }
  | { type: 'flipped'; at: ClearingId; plot: Plot }
  /** A plot from the supply takes its place, face up (Rootbotics 11.7.1). */
  | { type: 'replaced'; at: ClearingId; plot: Plot }
  | { type: 'tricked'; at: ClearingId; with: ClearingId }
  /** Law 13.2.4. The Corvids see the card, and nobody else but its owner does. */
  | { type: 'exposed'; at: ClearingId; by: Seat; guess: Plot; isRight: boolean; card: CardId | null }
  /** It left the map in any other way. */
  | { type: 'plotLost'; at: ClearingId; plot: Plot | null };

export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
export const plotAt = (g: Game, seat: Seat, at: ClearingId) => ownOf(g, seat).plots[at];
const placesWhere = (g: Game, seat: Seat, isUp: boolean): ClearingId[] =>
  Object.entries(ownOf(g, seat).plots)
    .filter(([, x]) => x.isUp === isUp)
    .map(([at]) => at);
export const faceUp = (g: Game, seat: Seat): ClearingId[] => placesWhere(g, seat, true);
export const faceDown = (g: Game, seat: Seat): ClearingId[] => placesWhere(g, seat, false);
export const countUp = (g: Game, seat: Seat, plot: Plot): number =>
  faceUp(g, seat).filter((at) => plotAt(g, seat, at)?.plot === plot).length;

/** Only for the Corvids: which plots they can still place. */
export function plotsLeft(g: Game, seat: Seat): Record<Plot, number> {
  const onMap = Object.values(ownOf(g, seat).plots);
  const left = (plot: Plot) => PER_PLOT - onMap.filter((x) => x.plot === plot).length;
  return Object.fromEntries(PLOTS.map((plot) => [plot, left(plot)])) as Record<Plot, number>;
}
export function placedThisTurn(g: Game, seat: Seat): number {
  const { turn, count } = ownOf(g, seat).placed;
  return turn === g.s.turn.number ? count : 0;
}

/** Any plot that isn't face up can be under any face-down one, or still with the Corvids. */
export function imagined(own: Own, mixed: (plots: Plot[]) => Plot[]): Own {
  const up = Object.values(own.plots).filter((x) => x.isUp);
  const unseen = PLOTS.flatMap((plot) =>
    Array<Plot>(PER_PLOT - up.filter((x) => x.plot === plot).length).fill(plot),
  );
  const dealt = mixed(unseen);
  const plots = Object.entries(own.plots).map(([at, x]) => [
    at,
    x.isUp ? x : { ...x, plot: dealt.pop() ?? x.plot },
  ]);
  return { ...own, plots: Object.fromEntries(plots) };
}

export function evolve(own: Own, e: CorvidEvent): void {
  switch (e.type) {
    case 'plotted':
      if (!e.plot) throw new Error('nobody knows which plot was placed');
      own.plots[e.at] = { plot: e.plot, isUp: false };
      own.placed = { turn: e.turn, count: own.placed.turn === e.turn ? own.placed.count + 1 : 1 };
      return;
    case 'flipped':
    case 'replaced':
      own.plots[e.at] = { plot: e.plot, isUp: true };
      return;
    case 'tricked': {
      const [one, other] = [own.plots[e.at], own.plots[e.with]];
      if (!one || !other) throw new Error('there is no plot to swap');
      own.plots[e.at] = other;
      own.plots[e.with] = one;
      return;
    }
    case 'exposed':
      if (e.isRight) delete own.plots[e.at];
      return;
    case 'plotLost':
      delete own.plots[e.at];
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}

/** A raid shows itself by what it does (Law 13.7.4). Nobody asks what the others were. */
export function redact(e: CorvidEvent, isOwner: boolean): FactionEvent {
  switch (e.type) {
    case 'plotted':
      return { type: e.type, at: e.at, plot: isOwner ? e.plot : null, turn: e.turn };
    case 'flipped':
    case 'replaced':
      return { type: e.type, at: e.at, plot: e.plot };
    case 'tricked':
      return { type: e.type, at: e.at, with: e.with };
    case 'exposed': {
      const { type, at, by, guess, isRight, card } = e;
      return { type, at, by, guess, isRight, card: isOwner ? card : null };
    }
    case 'plotLost':
      return { type: e.type, at: e.at, plot: isOwner || e.plot === 'raid' ? e.plot : null };
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
export const reveals = (e: CorvidEvent): boolean =>
  e.type === 'flipped' || e.type === 'replaced' || e.type === 'exposed' || e.type === 'plotLost';
