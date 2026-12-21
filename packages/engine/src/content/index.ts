import type { CardId, CardInfo, ClearingId, MapInfo } from '../core/types.ts';
import { toyDeck, toyMap } from './toy.ts';

const maps: Record<string, MapInfo> = { [toyMap.id]: toyMap };
export const decks: Record<string, CardInfo[]> = { toy: toyDeck };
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
