import {
  type CardId,
  type CardSuit,
  type ClearingId,
  type FactionId,
  findCard,
  findQuest,
  type HeldItem,
  type Item,
  mapFor,
  type PlayerView,
  type Seat,
} from '@root/engine';
import type { PlayerInfo, RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { factionsOf } from './seats.ts';

const ITEM_NAMES: Record<Item, string> = {
  boot: 'Boot',
  bag: 'Bag',
  crossbow: 'Crossbow',
  hammer: 'Hammer',
  sword: 'Sword',
  tea: 'Tea',
  coins: 'Coins',
  torch: 'Torch',
  club: 'Club',
};
/** In the middle of a sentence. */
export const ITEMS_IN_TEXT: Record<Item, string> = {
  boot: 'boots',
  bag: 'a bag',
  crossbow: 'a crossbow',
  hammer: 'a hammer',
  sword: 'a sword',
  tea: 'tea',
  coins: 'coins',
  torch: 'a torch',
  club: 'a club',
};
const SOME_ITEMS: Record<Item, string> = {
  boot: 'boots',
  bag: 'bags',
  crossbow: 'crossbows',
  hammer: 'hammers',
  sword: 'swords',
  tea: 'teas',
  coins: 'coins',
  torch: 'torches',
  club: 'clubs',
};
/** Each kind once: "2 bags", "tea". */
export const itemsInText = (items: readonly Item[]): string[] =>
  [...Map.groupBy(items, (item) => item)].map(([item, { length }]) =>
    length === 1 ? ITEMS_IN_TEXT[item] : `${length} ${SOME_ITEMS[item]}`,
  );
export const itemName = (item: Item) => ITEM_NAMES[item];
/** Empty for an item that is face up and undamaged. Other factions' crafted items always are. */
export const itemState = (item: Pick<HeldItem, 'exhausted' | 'damaged'> | undefined) =>
  [item?.damaged && 'damaged', item?.exhausted && 'face down'].filter(Boolean).join(', ');

export const suitName = (suit: CardSuit) => suit.charAt(0).toUpperCase() + suit.slice(1);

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
  winter: {
    c1: 'top left',
    c2: 'upper middle',
    c3: 'top',
    c4: 'top right',
    c5: 'left',
    c6: 'centre left',
    c7: 'centre right',
    c8: 'right',
    c9: 'bottom left',
    c10: 'bottom',
    c11: 'lower middle',
    c12: 'bottom right',
  },
  lake: {
    c1: 'top left',
    c2: 'top',
    c3: 'upper left',
    c4: 'top right',
    c5: 'upper middle',
    c6: 'left',
    c7: 'centre',
    c8: 'right',
    c9: 'bottom left',
    c10: 'lower middle',
    c11: 'bottom',
    c12: 'bottom right',
  },
  mountain: {
    c1: 'top left',
    c2: 'top',
    c3: 'top right',
    c4: 'upper left',
    c5: 'centre',
    c6: 'left',
    c7: 'right',
    c8: 'centre right',
    c9: 'lower middle',
    c10: 'bottom left',
    c11: 'bottom',
    c12: 'bottom right',
  },
  marsh: {
    c1: 'top left',
    c2: 'top',
    c3: 'upper right',
    c4: 'top right',
    c5: 'upper left',
    c6: 'centre',
    c7: 'centre right',
    c8: 'left',
    c9: 'centre left',
    c10: 'lower right',
    c11: 'right',
    c12: 'lower left',
    c13: 'bottom left',
    c14: 'bottom',
    c15: 'bottom right',
  },
  gorge: {
    c1: 'top left',
    c2: 'top',
    c3: 'top right',
    c4: 'upper middle',
    c5: 'upper left',
    c6: 'centre right',
    c7: 'left',
    c8: 'centre',
    c9: 'right',
    c10: 'bottom left',
    c11: 'bottom',
    c12: 'bottom right',
  },
};
/** As shown on the board. */
export const clearingNumber = (id: ClearingId) => id.replace(/^c/, '');

/** "Root Tea (Mouse)", because several cards share a name. */
export const cardName = ({ name, suit }: { name: string; suit: CardSuit }) => `${name} (${suitName(suit)})`;

/** Turns ids into the words shown on screen. */
export interface Names {
  seat: (seat: Seat) => string;
  faction: (seat: Seat) => FactionId;
  /** "Fox 1 (top left)" */
  clearing: (id: ClearingId) => string;
  /** "Fox 1", as on the board, where there are many of them. */
  shortClearing: (id: ClearingId) => string;
  card: (id: CardId) => string;
  /** "Sword", or "Sword (damaged, face down)", because which of them is chosen matters. */
  item: (piece: { id: string; item: Item }) => string;
  /** "a sawmill", "3 wood" */
  pieces: (piece: { seat: Seat; kind: string; name: string; count: number }) => string;
}

export function makeNames(
  players: PlayerInfo[],
  factions: FactionId[],
  { mapId, terrain }: Pick<PlayerView, 'mapId' | 'terrain'>,
  held: HeldItem[] = [],
): Names {
  const map = mapFor(mapId, terrain);
  const shortClearing = (id: ClearingId) => {
    const own = factions.map((f) => factionUi(f).ownClearing).find((c) => c?.id === id);
    if (own) return own.name;
    const suit = map.clearings.find((c) => c.id === id)?.suit;
    return `${suit ? suitName(suit) : 'Clearing'} ${clearingNumber(id)}`;
  };
  const seated = factions.map((_, seat) => players.find((p) => p.seat === seat)?.name);
  return {
    faction: (seat) => factions[seat] ?? '',
    seat(seat) {
      const faction = factionUi(factions[seat] ?? '').name;
      const name = seated[seat];
      if (!name) return faction;
      const shared = seated.filter((n) => n?.toLowerCase() === name.toLowerCase()).length > 1;
      return shared ? `${name} (${faction})` : name;
    },
    shortClearing,
    clearing(id) {
      const place = PLACES[mapId]?.[id];
      return `${shortClearing(id)}${place ? ` (${place})` : ''}`;
    },
    card(id) {
      const card = findCard(id) ?? findQuest(id);
      return card ? cardName(card) : id;
    },
    item({ id, item }) {
      const state = itemState(held.find((i) => i.id === id));
      return `${itemName(item)}${state ? ` (${state})` : ''}`;
    },
    pieces({ seat, kind, name, count: n }) {
      const own = factionUi(factions[seat] ?? '').pieces[name];
      if (kind === 'warrior' && !own) return warriors(n);
      const piece = own ?? { one: `a ${name}`, many: `${name}s` };
      return n === 1 ? piece.one : `${n} ${piece.many}`;
    },
  };
}

/** What a player is called in this game, also by someone who only knows their id. */
export function playerName({ players, view }: RoomState, id: number): string {
  const player = players.find((p) => p.id === id);
  if (!player || player.seat === null || !view) return player?.name ?? 'that player';
  const factions = factionsOf(view);
  return makeNames(players, factions, view).seat(player.seat);
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const warriors = (n: number) => count(n, 'warrior');

const list = new Intl.ListFormat('en', { type: 'conjunction' });
export const join = (items: string[]) => list.format(items);
const choice = new Intl.ListFormat('en', { type: 'disjunction' });
export const joinOr = (items: string[]) => choice.format(items);

/** "+2" or "−1", with a real minus. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** With a capital, to start a sentence. */
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
