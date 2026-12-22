import type { CardInfo, CardSuit, MapInfo } from '../core/types.ts';

/** Milestone 0 stand-ins. Replaced by the Autumn map and the base deck in milestone 1. */
export const toyMap: MapInfo = {
  id: 'toy',
  name: 'Practice clearing',
  clearings: [
    { id: 'nw', suit: 'fox', x: 160, y: 130, slots: 1, ruin: false },
    { id: 'ne', suit: 'rabbit', x: 640, y: 130, slots: 1, ruin: false },
    { id: 'mid', suit: 'mouse', x: 400, y: 300, slots: 1, ruin: false },
    { id: 'sw', suit: 'rabbit', x: 160, y: 470, slots: 1, ruin: false },
    { id: 'se', suit: 'fox', x: 640, y: 470, slots: 1, ruin: false },
  ],
  paths: [
    ['nw', 'ne'],
    ['nw', 'mid'],
    ['nw', 'sw'],
    ['ne', 'mid'],
    ['ne', 'se'],
    ['mid', 'sw'],
    ['mid', 'se'],
    ['sw', 'se'],
  ],
  rivers: [],
  forests: [],
  opposites: [
    ['nw', 'se'],
    ['ne', 'sw'],
  ],
};

const suits: CardSuit[] = ['fox', 'rabbit', 'mouse', 'bird'];
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const toyDeck: CardInfo[] = suits.flatMap((suit) => [
  ...Array.from({ length: 2 }, (_, i) => ({
    id: `ambush-${suit}-${i + 1}`,
    name: `Ambush! (${title(suit)})`,
    suit,
    kind: 'ambush' as const,
    text: 'At start of battle, defender may play to deal two immediate hits, unless foiled.',
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    id: `plain-${suit}-${i + 1}`,
    name: `${title(suit)} card`,
    suit,
    kind: 'plain' as const,
    text: 'No effect in this practice game.',
  })),
]);
