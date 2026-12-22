import type { CardId, CardInfo, ClearingId, MapInfo } from '../core/types.ts';
import { autumn } from './autumn.ts';
import { baseDeck } from './baseDeck.ts';

const maps: Record<string, MapInfo> = { [autumn.id]: autumn };
const decks: Record<string, CardInfo[]> = { base: baseDeck };
const cards = new Map(
  Object.values(decks)
    .flat()
    .map((c) => [c.id, c]),
);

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
export function getCard(id: CardId): CardInfo {
  const c = cards.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}
export function getClearing(map: MapInfo, id: ClearingId) {
  const c = map.clearings.find((x) => x.id === id);
  if (!c) throw new Error(`unknown clearing ${id}`);
  return c;
}
