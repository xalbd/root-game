import type { FactionEvent } from '../../core/events.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Zone } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { clearingsOf, piecesAt } from '../../rules/queries.ts';
import {
  otherSide,
  RELICS,
  RETINUE,
  type Relic,
  relicOf,
  type Slot,
  VALUES,
  WAY_NAMES,
  wayType,
} from './board.ts';

export type Own = {
  /** Faithful Retainers in each column of the Retinue (Law 15.3.5). They are no cards of the deck. */
  retainers: Record<Slot, number>;
  /** Values that have been turned over, wherever those relics are now. */
  found: Record<Relic, number[]>;
  /** Relics on the faction board, from left to right. */
  recovered: Record<Relic, number[]>;
  /** What the Retinue has done in this column this turn. Each card acts once. */
  acted: { turn: number; slot: Slot; cards: CardId[]; retainers: number };
};
export type KeepersEvent =
  | { type: 'found'; relic: Relic; value: number }
  | { type: 'recovered'; relic: Relic; value: number; at: ClearingId }
  /** `to` is null once it leaves the game. */
  | { type: 'retainerMoved'; from: Slot; to: Slot | null }
  /** `card` is null for a Faithful Retainer. */
  | { type: 'acted'; turn: number; slot: Slot; card: CardId | null };

const each = <T>(of: () => T) => ({ figure: of(), tablet: of(), jewelry: of() });
export const initial = (): Own => ({
  retainers: { move: 1, delve: 1, recover: 1 },
  found: each(() => []),
  recovered: each(() => []),
  acted: { turn: 0, slot: 'move', cards: [], retainers: 0 },
});
export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;

export const slotZone = (seat: Seat, slot: Slot): Zone => ({ zone: 'pile', seat, pile: slot });
export const cardsIn = (g: Game, seat: Seat, slot: Slot): CardId[] => seatOf(g, seat).piles[slot] ?? [];
export const retinueSize = (g: Game, seat: Seat): number =>
  RETINUE.reduce((n, slot) => n + cardsIn(g, seat, slot).length + ownOf(g, seat).retainers[slot], 0);

export const say = (c: Ctx, seat: Seat, event: KeepersEvent) => c.emit({ type: 'faction', seat, event });

/** The relics in a clearing, one entry for each. */
export const relicsAt = (g: Game, seat: Seat, at: ClearingId): { name: string; count: number }[] =>
  piecesAt(g, at, seat).filter((p) => p.kind === 'token' && relicOf(p.name) !== null);
/** The types of the waystations in a clearing. */
export const waysAt = (g: Game, seat: Seat, at: ClearingId): Relic[] =>
  piecesAt(g, at, seat).flatMap((p) => wayType(p.name) ?? []);
const waysOnMap = (g: Game, seat: Seat): string[] =>
  clearingsOf(g).flatMap((at) =>
    piecesAt(g, at, seat)
      .filter((p) => wayType(p.name))
      .map((p) => p.name),
  );
/** Both sides of every waystation that isn't on the map. */
export function waysLeft(g: Game, seat: Seat): string[] {
  const placed = waysOnMap(g, seat);
  return WAY_NAMES.filter((name) => !placed.includes(name) && !placed.includes(otherSide(name)));
}
/** Law 15.6.3. */
export const drawCount = (g: Game, seat: Seat): number => 1 + waysOnMap(g, seat).length;

export function evolve(own: Own, e: KeepersEvent): void {
  switch (e.type) {
    case 'found':
      own.found[e.relic].push(e.value);
      return;
    case 'recovered':
      own.recovered[e.relic].push(e.value);
      return;
    case 'retainerMoved':
      if (own.retainers[e.from] === 0) throw new Error(`there is no retainer in ${e.from}`);
      own.retainers[e.from]--;
      if (e.to === null && own.acted.slot === e.from) own.acted.retainers--;
      if (e.to) own.retainers[e.to]++;
      return;
    case 'acted':
      if (own.acted.turn !== e.turn || own.acted.slot !== e.slot)
        own.acted = { turn: e.turn, slot: e.slot, cards: [], retainers: 0 };
      if (e.card) own.acted.cards.push(e.card);
      else own.acted.retainers++;
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
/** Everything lies open. */
export function redact(e: KeepersEvent): FactionEvent {
  switch (e.type) {
    case 'found':
    case 'recovered':
    case 'retainerMoved':
    case 'acted':
      return { ...e };
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
/** Nobody knew the value of a relic before it is turned over. */
export const reveals = (e: KeepersEvent): boolean => e.type === 'found';

/** What a relic can still be worth when it is turned over. Everyone can work it out. */
export function valuesLeft(own: Own, relic: Relic): number[] {
  const left = [...VALUES];
  for (const value of own.found[relic]) left.splice(left.indexOf(value), 1);
  return left;
}
/** Columns of the Relics table with one of each type (Law 15.5.2.3.2). */
export const setsOf = ({ recovered }: Pick<Own, 'recovered'>): number =>
  Math.min(...RELICS.map((x) => recovered[x].length));
