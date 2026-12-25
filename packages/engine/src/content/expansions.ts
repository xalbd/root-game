import type { FactionId } from '../core/types.ts';

/** What Leder sells in one box, as far as it can't be added by itself. Decks, landmarks and hirelings are also sold on their own. */
export interface Expansion {
  id: string;
  name: string;
  factions: FactionId[];
  maps: string[];
  /** Vagabonds (Law 26). */
  characters: string[];
}
/** In the order in which they came out. All that is in none of them is in the base game. */
export const EXPANSIONS: readonly Expansion[] = [
  {
    id: 'riverfolk',
    name: 'Riverfolk',
    factions: ['cult', 'riverfolk', 'vagabond-2'],
    maps: [],
    characters: ['vagrant', 'arbiter', 'scoundrel'],
  },
  {
    id: 'underworld',
    name: 'Underworld',
    factions: ['duchy', 'corvid'],
    maps: ['lake', 'mountain'],
    characters: [],
  },
  { id: 'marauder', name: 'Marauder', factions: ['hundreds', 'keepers'], maps: [], characters: [] },
  {
    id: 'homeland',
    name: 'Homeland',
    factions: ['council', 'diaspora', 'knaves'],
    maps: ['marsh', 'gorge'],
    characters: ['cheat', 'gladiator', 'jailor'],
  },
];
/** Small boxes that nobody is asked about. What is in them comes only with everything. */
const PACKS: readonly Expansion[] = [
  {
    id: 'vagabonds',
    name: 'Vagabond Pack',
    factions: [],
    maps: [],
    characters: ['adventurer', 'harrier', 'ronin'],
  },
];

/** The expansions that a game is played with, beside the base game. Null or nothing if everything can be used. */
export type Boxes = string[] | null | undefined;

/** Whether something is in the base game or in one of these. */
export function isInBoxes(boxes: Boxes, kind: 'factions' | 'maps' | 'characters', id: string): boolean {
  const box = [...EXPANSIONS, ...PACKS].find((x) => x[kind].includes(id));
  return !boxes || !box || boxes.includes(box.id);
}
