import type { FactionId } from '@root/engine';
import { createContext, useContext } from 'react';
import { factionUi } from '../../factions/index.ts';
import type { Explained } from '../../factions/types.ts';

/** Whose board something is printed on. */
export const BoardFaction = createContext<FactionId | null>(null);

/** What an action on this board does. */
export function useExplained(action: string) {
  const faction = useContext(BoardFaction);
  return faction ? factionUi(faction).explains?.[action] : undefined;
}

/** What every board has. A faction with something different there says so in its own `parts`. */
const PARTS: Record<string, Explained> = {
  crafted: {
    text: 'What was crafted and stays: cards with a lasting effect, at most one of each, and items.',
    law: '4.1',
  },
  supply: {
    text: 'Pieces that are not on the map. They come back here when they are removed.',
    law: '1.5.4',
  },
};

/** What a part of this board is for. */
export function usePart(part: string) {
  const faction = useContext(BoardFaction);
  return (faction && factionUi(faction).parts?.[part]) ?? PARTS[part];
}
