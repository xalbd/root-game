import type { CardId, CardInfo, ClearingId, MapInfo } from '../core/types.ts';
import { baseDeck } from './baseDeck.ts';
import { exilesDeck } from './exilesDeck.ts';
import { frogCards } from './frogCards.ts';
import { autumn } from './maps/autumn.ts';
import { gorge } from './maps/gorge.ts';
import { lake } from './maps/lake.ts';
import { marsh } from './maps/marsh.ts';
import { mountain } from './maps/mountain.ts';
import { winter } from './maps/winter.ts';
import { squiresDeck } from './squiresDeck.ts';

/** In the order in which they are offered. */
export const MAPS: readonly MapInfo[] = [autumn, winter, lake, mountain, marsh, gorge];
const maps: Record<string, MapInfo> = Object.fromEntries(MAPS.map((m) => [m.id, m]));
/** In the order in which they are offered (Law 19.2). */
export const DECKS: readonly { id: string; name: string }[] = [
  { id: 'base', name: 'Standard' },
  { id: 'exiles', name: 'Exiles & Partisans' },
  { id: 'squires', name: 'Squires & Disciples' },
];
const decks: Record<string, CardInfo[]> = { base: baseDeck, exiles: exilesDeck, squires: squiresDeck };
const cards = new Map([...Object.values(decks).flat(), ...frogCards].map((c) => [c.id, c]));

/** As it is printed. `mapFor` adds the markers on it. */
export function getMap(id: string): MapInfo {
  const m = maps[id];
  if (!m) throw new Error(`unknown map ${id}`);
  return m;
}
export function getDeck(id: string): CardInfo[] {
  const d = decks[id];
  if (!d) throw new Error(`unknown deck ${id}`);
  return d;
}
/** Also accepts ids of cards from outside the deck, such as quests, which have no `CardInfo`. */
/** Of every deck, with those that a faction adds. */
export const allCards = (): CardInfo[] => [...cards.values()];
export const findCard = (id: CardId): CardInfo | undefined => cards.get(id);
export function getCard(id: CardId): CardInfo {
  const c = cards.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}
/** For a label. The dominance cards all have the same name, so theirs says the suit as well. */
export function titleOf(id: CardId): string {
  const { kind, name, suit } = getCard(id);
  return kind === 'dominance' ? `${name} (${suit.charAt(0).toUpperCase()}${suit.slice(1)})` : name;
}
export function getClearing(map: MapInfo, id: ClearingId) {
  const c = map.clearings.find((x) => x.id === id);
  if (!c) throw new Error(`unknown clearing ${id}`);
  return c;
}
/** A map and deck that aren't part of the app, such as those in tests. */
export function addContent(map: MapInfo, deck: { id: string; cards: CardInfo[] }) {
  maps[map.id] = map;
  decks[deck.id] = deck.cards;
  for (const c of deck.cards) cards.set(c.id, c);
}
