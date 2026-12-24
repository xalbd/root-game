/** Law 15.2.1. */
export const RELICS = ['figure', 'tablet', 'jewelry'] as const;
export type Relic = (typeof RELICS)[number];
/** What the four relics of each type are worth. */
export const VALUES = [1, 2, 3, 3];
/** For filling a column with one relic of each type (Law 15.5.2.3.2). */
export const SET_POINTS = 2;

/** A relic whose value shows. With its value hidden, its name is just its type. */
export const relicName = (relic: Relic, value: number): string => `${relic}-${value}`;
/** Null for anything that isn't a relic, and a value of null for one that nobody has turned over yet. */
export function relicOf(name: string): { relic: Relic; value: number | null } | null {
  const [type, value] = name.split('-');
  const relic = RELICS.find((x) => x === type);
  return relic ? { relic, value: value === undefined ? null : Number(value) } : null;
}

/** Law 15.2.2: the types on the two sides of each waystation. */
export const WAYSTATIONS: [Relic, Relic][] = [
  ['figure', 'tablet'],
  ['tablet', 'jewelry'],
  ['jewelry', 'figure'],
];
/** A waystation is a different piece on each side, and only one of the two is ever on the map. */
export const wayName = (up: Relic, down: Relic): string => `way-${up}-${down}`;
export const WAY_NAMES = WAYSTATIONS.flatMap(([a, b]) => [wayName(a, b), wayName(b, a)]);
/** The type that a waystation shows. */
export const wayType = (name: string): Relic | null =>
  WAY_NAMES.includes(name) ? (name.split('-')[1] as Relic) : null;
export const otherSide = (name: string): string => {
  const [, up, down] = name.split('-') as [string, Relic, Relic];
  return wayName(down, up);
};

/** The columns of the Retinue, from left to right (Law 15.5.2). */
export const RETINUE = ['move', 'delve', 'recover'] as const;
export type Slot = (typeof RETINUE)[number];
export const RETINUE_LIMIT = 10;
