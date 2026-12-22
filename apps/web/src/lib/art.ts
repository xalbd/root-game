import type { CardId, FactionId, Item } from '@root/engine';

/* Leder Games' own pictures, in public/art. See the README there. */

/** Copies of a card share a picture. Also for quests, and for Eyrie leaders and Vagabond characters by their id. */
export const cardArt = (id: CardId) => `/art/cards/${id.replace(/-\d+$/, '')}.webp`;
export const itemArt = (item: Item) => `/art/items/${item}.webp`;
export const factionArt = (faction: FactionId) => `/art/factions/${faction}.webp`;
