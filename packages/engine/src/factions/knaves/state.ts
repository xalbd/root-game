import type { FactionEvent } from '../../core/events.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ForestId, HeldItem, Item, Location, Seat } from '../../core/types.ts';
import { factionOf, seatOf } from '../../rules/hooks.ts';
import { placePieces } from '../../rules/pieces.ts';
import {
  campedAt,
  championAt,
  followersAt,
  inSupply,
  isEnemy,
  mapOf,
  placesOf,
  tokensAt,
} from '../../rules/queries.ts';
import { ACCLAIM, type Captain, CREW } from './board.ts';

/** What the battle in progress is. `raid` is a Skirmish out of a clearing (Law 23.6.2). */
export type Fight = 'battle' | 'assault' | 'skirmish' | 'raid' | 'nab';
export type Own = {
  /** The three that were chosen. */
  captains: Captain[];
  /** Those whose cards are face down. */
  spent: Captain[];
  acting: Captain | null;
  /** The Acting Captain came to the map this turn (Law 18.4). */
  isLate: boolean;
  fight: Fight | null;
  /** An item that is crafted now scores nothing (Law 18.5.1.3). */
  isFilching: boolean;
};
export type KnavesEvent =
  | { type: 'captainChosen'; captain: Captain }
  | { type: 'readied'; captain: Captain; isLate: boolean }
  | { type: 'retired'; captain: Captain }
  | { type: 'tookItEasy' }
  | { type: 'fightBegun'; fight: Fight }
  | { type: 'fightOver' }
  | { type: 'filching'; isOn: boolean };

export const initial = (): Own => ({
  captains: [],
  spent: [],
  acting: null,
  isLate: false,
  fight: null,
  isFilching: false,
});
export const ownOf = (g: Game, seat: Seat): Own => seatOf(g, seat).own as Own;
export const say = (c: Ctx, seat: Seat, event: KnavesEvent) => c.emit({ type: 'faction', seat, event });

export function evolve(own: Own, e: KnavesEvent): void {
  switch (e.type) {
    case 'captainChosen':
      own.captains.push(e.captain);
      return;
    case 'readied':
      own.acting = e.captain;
      own.isLate = e.isLate;
      return;
    case 'retired':
      own.spent.push(e.captain);
      own.acting = null;
      own.isLate = false;
      return;
    case 'tookItEasy':
      own.spent = [];
      return;
    case 'fightBegun':
      own.fight = e.fight;
      return;
    case 'fightOver':
      own.fight = null;
      return;
    case 'filching':
      own.isFilching = e.isOn;
      return;
    default:
      e satisfies never;
      throw new Error('unknown event');
  }
}
/** Everything lies open. */
export function redact(e: KnavesEvent): FactionEvent {
  switch (e.type) {
    case 'captainChosen':
    case 'readied':
    case 'retired':
    case 'tookItEasy':
    case 'fightBegun':
    case 'fightOver':
    case 'filching':
      return { ...e };
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}

/** Where the Acting Captain is, or null if there is none on the map. */
export function actingAt(g: Game, seat: Seat): Location | null {
  const { acting } = ownOf(g, seat);
  return acting && championAt(g, seat, acting);
}
export const isActing = (g: Game, seat: Seat, captain: Captain): boolean => ownOf(g, seat).acting === captain;
export const allSpent = (g: Game, seat: Seat): boolean => ownOf(g, seat).spent.length === CREW;

/** Law 18.2.2. */
export const readyItems = (g: Game, seat: Seat, item?: Item): HeldItem[] =>
  seatOf(g, seat).items.filter((x) => !x.exhausted && (item === undefined || x.item === item));

/** Skunks without the Captains beside them. */
export const skunksAt = (g: Game, seat: Seat, place: Location): number =>
  place.at === 'clearing'
    ? followersAt(g, place.clearing, seat)
    : campedAt(g, place.forest, seat) - captainsIn(g, seat, place.forest);
const captainsIn = (g: Game, seat: Seat, forest: ForestId): number =>
  ownOf(g, seat).captains.filter((x) => {
    const place = championAt(g, seat, x);
    return place?.at === 'forest' && place.forest === forest;
  }).length;

export type Prisoners = { seat: Seat; count: number };
/** Law 18.2.6: enemy warriors in a forest. */
export const prisonersIn = (g: Game, seat: Seat, forest: ForestId): Prisoners[] =>
  [...g.s.seats.keys()].flatMap((who) => {
    // Nobody else's warriors get there, so partners in a coalition count as well.
    const count = who === seat || factionOf(g, who).roams ? 0 : campedAt(g, forest, who);
    return count > 0 ? [{ seat: who, count }] : [];
  });
export const prisonersOf = (g: Game, seat: Seat, who: Seat): number =>
  mapOf(g).forests.reduce(
    (n, { id }) => n + prisonersIn(g, seat, id).reduce((m, p) => m + (p.seat === who ? p.count : 0), 0),
    0,
  );
export const prisonerCount = (g: Game, seat: Seat): number =>
  [...g.s.seats.keys()].reduce((n, who) => n + prisonersOf(g, seat, who), 0);
/** Whoever has the most, if anyone has any (Law 18.6.3). */
export function mostHeld(g: Game, seat: Seat): Seat[] {
  const held = [...g.s.seats.keys()]
    .filter((who) => isEnemy(g, seat, who))
    .map((who) => ({ who, n: prisonersOf(g, seat, who) }));
  const most = Math.max(0, ...held.map((x) => x.n));
  return most === 0 ? [] : held.filter((x) => x.n === most).map((x) => x.who);
}

export const acclaimedPlaces = (g: Game, seat: Seat) => placesOf(g, seat, ACCLAIM);
/** Law 18.6.1. */
export const pointsFor = (count: number): number => Math.floor(count / 2);

/** Skunks at a place, as far as they go. Returns how many. */
export function placeSkunks(c: Ctx, seat: Seat, place: Location, count = 1): number {
  if (place.at === 'clearing') return placePieces(c, seat, 'warrior', place.clearing, count);
  const n = Math.min(count, inSupply(c, seat, 'warrior'));
  if (n > 0) c.emit({ type: 'warriorsCamped', seat, name: 'warrior', forest: place.forest, count: n });
  return n;
}
export const hasAcclaim = (g: Game, seat: Seat, place: Location): boolean =>
  place.at === 'clearing' && tokensAt(g, place.clearing, seat, ACCLAIM) > 0;
