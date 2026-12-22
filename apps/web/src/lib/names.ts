import { type CardId, type ClearingId, type FactionId, getCard, getMap, type Seat } from '@root/engine';
import type { PlayerInfo, RoomState } from '@root/protocol';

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

const CLEARINGS: Record<string, Record<ClearingId, string>> = {
  toy: { nw: 'North-west', ne: 'North-east', mid: 'Middle', sw: 'South-west', se: 'South-east' },
};

/** Turns ids into the words shown on screen. */
export interface Names {
  seat: (seat: Seat) => string;
  faction: (seat: Seat) => FactionId;
  /** "North-west (fox)" */
  clearing: (id: ClearingId) => string;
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
      const place = CLEARINGS[mapId]?.[id] ?? `Clearing ${id}`;
      return suit ? `${place} (${suit})` : place;
    },
    card: (id) => getCard(id).name,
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
