import type { FactionId } from '@root/engine';
import { createContext, useContext } from 'react';
import { factionUi } from '../../factions/index.ts';

/** Whose board something is printed on. */
export const BoardFaction = createContext<FactionId | null>(null);

/** What an action on this board does. */
export function useExplained(action: string) {
  const faction = useContext(BoardFaction);
  return faction ? factionUi(faction).explains?.[action] : undefined;
}
