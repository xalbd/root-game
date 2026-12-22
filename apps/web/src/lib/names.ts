import {
  type CardId,
  type CardSuit,
  type ClearingId,
  type FactionId,
  findCard,
  getMap,
  type Seat,
} from '@root/engine';
import type { PlayerInfo, RoomState } from '@root/protocol';

export const suitName = (suit: CardSuit) => suit.charAt(0).toUpperCase() + suit.slice(1);

export type Shape = 'circle' | 'square' | 'triangle' | 'diamond';
export interface FactionLook {
  name: string;
  /** Two letters, for places too small for a name. */
  code: string;
  shape: Shape;
  /** Matches the --color-player-* tokens. */
  color: string;
}

const FACTIONS: Record<FactionId, FactionLook> = {
  orange: { name: 'Orange', code: 'OR', shape: 'circle', color: 'orange' },
  blue: { name: 'Blue', code: 'BL', shape: 'square', color: 'blue' },
  green: { name: 'Green', code: 'GN', shape: 'triangle', color: 'green' },
  grey: { name: 'Grey', code: 'GY', shape: 'diamond', color: 'grey' },
};
export const factionLook = (id: FactionId): FactionLook =>
  FACTIONS[id] ?? { name: id, code: id.slice(0, 2).toUpperCase(), shape: 'circle', color: 'grey' };

/** Where each clearing is, so that its name can be found on the board. */
const PLACES: Record<string, Record<ClearingId, string>> = {
  autumn: {
    c1: 'top left',
    c2: 'top',
    c3: 'top right',
    c4: 'upper middle',
    c5: 'left',
    c6: 'centre left',
    c7: 'centre right',
    c8: 'right',
    c9: 'bottom left',
    c10: 'bottom',
    c11: 'lower middle',
    c12: 'bottom right',
  },
};
/** As shown on the board. */
export const clearingNumber = (id: ClearingId) => id.replace(/^c/, '');

/** Turns ids into the words shown on screen. */
export interface Names {
  seat: (seat: Seat) => string;
  faction: (seat: Seat) => FactionId;
  /** "Fox 1 (top left)" */
  clearing: (id: ClearingId) => string;
  /** "Root Tea (Mouse)", because several cards share a name. */
  card: (id: CardId) => string;
}

export function makeNames(players: PlayerInfo[], factions: FactionId[], mapId: string): Names {
  const map = getMap(mapId);
  const seated = factions.map((_, seat) => players.find((p) => p.seat === seat)?.name);
  return {
    faction: (seat) => factions[seat] ?? '',
    seat(seat) {
      const faction = factionLook(factions[seat] ?? '').name;
      const name = seated[seat];
      if (!name) return faction;
      const shared = seated.filter((n) => n?.toLowerCase() === name.toLowerCase()).length > 1;
      return shared ? `${name} (${faction})` : name;
    },
    clearing(id) {
      const suit = map.clearings.find((c) => c.id === id)?.suit;
      const place = PLACES[mapId]?.[id];
      return `${suit ? suitName(suit) : 'Clearing'} ${clearingNumber(id)}${place ? ` (${place})` : ''}`;
    },
    card(id) {
      const card = findCard(id);
      // Quests and the like have no card data of their own.
      return card ? `${card.name} (${suitName(card.suit)})` : id;
    },
  };
}

/** What a player is called in this game, also by someone who only knows their id. */
export function playerName({ players, view }: RoomState, id: number): string {
  const player = players.find((p) => p.id === id);
  if (!player || player.seat === null || !view) return player?.name ?? 'that player';
  const factions = view.seats.map((s) => s.faction);
  return makeNames(players, factions, view.mapId).seat(player.seat);
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const warriors = (n: number) => count(n, 'warrior');

const list = new Intl.ListFormat('en', { type: 'conjunction' });
export const join = (items: string[]) => list.format(items);
