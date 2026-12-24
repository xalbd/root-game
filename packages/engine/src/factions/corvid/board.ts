/** Law 13.7, in the order of the reference. */
export const PLOTS = ['bomb', 'snare', 'extortion', 'raid'] as const;
export type Plot = (typeof PLOTS)[number];

/** On the map every plot is this piece. Which one it is, is in the state of the Corvids (Law 13.2.2). */
export const PLOT = 'plot';
/** Two of each (Law 13.2.2). */
export const PER_PLOT = 2;

export const WARRIOR_COUNT = 15;
export const ACTIONS = 3;
