import type { Item } from '../../core/types.ts';

export const ACCLAIM = 'acclaim';
export const SKUNKS = 10;

type CaptainInfo = {
  name: string;
  /** Law 23: starting items. */
  items: [Item, Item];
  /** The ability on the card, in short. */
  brief: string;
};
/** Law 23. */
export const CAPTAINS = {
  thief: { name: 'Thief', items: ['boot', 'bag'], brief: 'may move after a Filch' },
  tinker: { name: 'Tinker', items: ['bag', 'hammer'], brief: 'draws a card after a Serve' },
  ranger: {
    name: 'Ranger',
    items: ['sword', 'crossbow'],
    brief: 'once per turn any item for Assault, Skirmish or Nab',
  },
  vagrant: {
    name: 'Vagrant',
    items: ['tea', 'coins'],
    brief: 'once per turn any item for Revel, Gift or Serve',
  },
  arbiter: { name: 'Arbiter', items: ['sword', 'coins'], brief: 'Assault: take a hit more to deal one more' },
  scoundrel: { name: 'Scoundrel', items: ['crossbow', 'tea'], brief: 'may Skirmish from a clearing' },
  adventurer: {
    name: 'Adventurer',
    items: ['hammer', 'coins'],
    brief: 'draws a card for acclaim placed at a ruin',
  },
  harrier: { name: 'Harrier', items: ['boot', 'crossbow'], brief: 'moves up to three times in a Dash' },
  ronin: { name: 'Ronin', items: ['boot', 'sword'], brief: 'may move before an Assault' },
  cheat: { name: 'Cheat', items: ['boot', 'tea'], brief: 'any two items for any item action' },
  gladiator: { name: 'Gladiator', items: ['sword', 'hammer'], brief: 'draws a card for each Assault' },
  jailor: {
    name: 'Jailor',
    items: ['crossbow', 'bag'],
    brief: 'Nab: deal a hit less to ignore a rolled one',
  },
} as const satisfies Record<string, CaptainInfo>;
export type Captain = keyof typeof CAPTAINS;
export const CAPTAIN_IDS = Object.keys(CAPTAINS) as Captain[];
export const isCaptain = (name: string): name is Captain => name in CAPTAINS;
export const CREW = 3;

/** Law 18.5.1.4: what each item can be flipped for. */
export const DEEDS = {
  dash: { name: 'Dash', item: 'boot', lawRef: '18.5.1.4.1' },
  assault: { name: 'Assault', item: 'sword', lawRef: '18.5.1.4.2' },
  skirmish: { name: 'Skirmish', item: 'crossbow', lawRef: '18.5.1.4.3' },
  nab: { name: 'Nab', item: 'bag', lawRef: '18.5.1.4.4' },
  revel: { name: 'Revel', item: 'tea', lawRef: '18.5.1.4.5' },
  gift: { name: 'Gift', item: 'coins', lawRef: '18.5.1.4.6' },
  serve: { name: 'Serve', item: 'hammer', lawRef: '18.5.1.4.7' },
} as const satisfies Record<string, { name: string; item: Item; lawRef: string }>;
export type Deed = keyof typeof DEEDS;
export const DEED_IDS = Object.keys(DEEDS) as Deed[];
export const isDeed = (action: string): action is Deed => action in DEEDS;

/** Captains who can flip other items than the printed ones: how many, for what, and how often. */
export const TRICKS: Partial<
  Record<Captain, { items: number; deeds: Deed[]; oncePerTurn: boolean; lawRef: string }>
> = {
  ranger: { items: 1, deeds: ['assault', 'skirmish', 'nab'], oncePerTurn: true, lawRef: '23.3.2' },
  vagrant: { items: 1, deeds: ['revel', 'gift', 'serve'], oncePerTurn: true, lawRef: '23.4.2' },
  cheat: { items: 2, deeds: DEED_IDS, oncePerTurn: false, lawRef: '23.10.2' },
};
