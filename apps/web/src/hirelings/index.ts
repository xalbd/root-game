import {
  type BanditsEvent,
  type BrigandEvent,
  type FactionId,
  HIRELINGS,
  type HirelingId,
} from '@root/engine';
import { FIGURE as ALLIANCE } from '../factions/alliance/icons.ts';
import { FIGURE as CORVID } from '../factions/corvid/icons.ts';
import { FIGURE as COUNCIL } from '../factions/council/icons.ts';
import { FIGURE as CULT } from '../factions/cult/icons.ts';
import { FIGURE as DIASPORA } from '../factions/diaspora/icons.ts';
import { FIGURE as DUCHY } from '../factions/duchy/icons.ts';
import { FIGURE as EYRIE } from '../factions/eyrie/icons.ts';
import { FIGURE as HUNDREDS } from '../factions/hundreds/icons.ts';
import { FIGURE as KEEPERS } from '../factions/keepers/icons.ts';
import { FIGURE as MARQUISE } from '../factions/marquise/icons.ts';
import { FIGURE as RIVERFOLK } from '../factions/riverfolk/icons.ts';
import type { FactionUi, Figure, Wooden } from '../factions/types.ts';
import { printed } from '../lib/art.ts';
import { count, ITEMS_IN_TEXT } from '../lib/names.ts';
import * as wood from './pieces.ts';

/** What a card's two sides look like. The factions that a card comes from are never in play with it (Law 19.6.5), so it can have their colour and figure. */
interface Look {
  color: FactionUi['color'];
  figure: Figure;
  wooden: Wooden;
  more?: Partial<FactionUi>;
}
const LOOKS: Record<HirelingId, Look> = {
  patrol: {
    color: 'orange',
    figure: MARQUISE,
    wooden: wood.PATROL,
    more: {
      boxed: {
        one: 'warrior on their card',
        many: 'warriors on their card',
        came: 'kept',
        gone: 'took back',
      },
    },
  },
  dynasty: { color: 'blue', figure: EYRIE, wooden: wood.DYNASTY },
  flotilla: { color: 'teal', figure: RIVERFOLK, wooden: wood.FLOTILLA, more: { strength: () => '' } },
  prophets: { color: 'yellow', figure: CULT, wooden: wood.PROPHET },
  spies: { color: 'plum', figure: CORVID, wooden: wood.SPY },
  bearers: { color: 'red', figure: HUNDREDS, wooden: wood.BEARER },
  vaults: {
    color: 'steel',
    figure: KEEPERS,
    wooden: wood.KEEPER,
    more: {
      pieces: { vault: { one: 'a vault', many: 'vaults', icon: printed('vault') } },
      onMap: {
        vault: {
          text: 'Every turn the Vault Keepers battle at their vaults, or place a warrior at each.',
          law: '',
        },
      },
    },
  },
  band: { color: 'magenta', figure: wood.outlineOf(wood.PLAYER, '#c3329f'), wooden: wood.PLAYER },
  protector: { color: 'gold', figure: wood.outlineOf(wood.PROTECTOR, '#a9791d'), wooden: wood.PROTECTOR },
  uprising: {
    color: 'green',
    figure: ALLIANCE,
    wooden: wood.REBEL,
    more: {
      actions: { revolt: 'Remove all enemies', place: 'Place a warrior' },
      sentence: (e, { seat }) => (e.type === 'rolled' ? `The die of ${seat} showed a ${e.suit}.` : null),
    },
  },
  expedition: {
    color: 'rose',
    figure: DUCHY,
    wooden: wood.DIGGER,
    more: {
      pieces: { foothold: { one: 'a foothold', many: 'footholds', icon: printed('foothold') } },
      onMap: { foothold: { text: 'The Expedition can place a warrior at each foothold.', law: '' } },
    },
  },
  roamers: {
    color: 'moss',
    figure: DIASPORA,
    wooden: wood.ROAMER,
    more: {
      pieces: { lilypad: { one: 'a lilypad', many: 'lilypads', icon: printed('lilypad') } },
      onMap: {
        lilypad: {
          text: 'Whoever hired the Roamers crafts with it. Then the Roamers battle at each lilypad, or more of them come.',
          law: '',
        },
      },
      piles: { wares: 'card' },
      intoPile: { wares: { did: 'turned up by the Frog Tinkers', end: '' } },
    },
  },
  advocates: { color: 'brown', figure: COUNCIL, wooden: wood.ADVOCATE },
  farmers: {
    color: 'corn',
    figure: wood.outlineOf(wood.FARMER, '#e8cfa0'),
    wooden: wood.FARMER,
    more: {
      pieces: { farm: { one: 'a farm', many: 'farms', icon: printed('farm') } },
      onMap: {
        farm: {
          text: 'Whoever hired the Farmers and rules a farm draws a card every turn. Removing a farm scores nothing.',
          law: '',
        },
      },
    },
  },
  bandits: {
    color: 'pink',
    figure: wood.outlineOf(wood.BANDIT, '#f58fb9'),
    wooden: wood.BANDIT,
    more: {
      sentence(e, { seat, player, clearing }) {
        const event = e as BanditsEvent;
        const { type, path } = event;
        const [a = '', b = ''] = path.split('-');
        const where = `the path between ${clearing(a)} and ${clearing(b)}`;
        if (event.type === 'robs') return `${seat} robbed ${player(event.from)} on ${where}.`;
        return type === 'lurks' ? `A bandit lies in wait on ${where}.` : `The bandit on ${where} left.`;
      },
    },
  },
  exile: {
    color: 'umber',
    figure: wood.outlineOf(wood.BEAR, '#2b2724'),
    wooden: wood.BEAR,
    more: {
      strength: ({ items }) => count(items.length, 'item'),
      limit: { by: 'items', only: (hits) => count(hits, 'item') },
      unarmed: 'No items',
      actions: {
        'use:exile.0': 'Move and battle with the Exile',
        'use:exile.9': 'Give the Exile an item',
        'use:brigand.0': 'The Brigand: take an item from a ruin',
        'use:brigand.1': 'The Brigand: exhaust an item to take a random card',
      },
      sentence(e, { seat, player }) {
        const { by, item, from } = e as BrigandEvent;
        return `${seat}: ${player(by)} exhausted ${ITEMS_IN_TEXT[item]} to take a random card from ${player(from)}.`;
      },
    },
  },
};

const uis = HIRELINGS.flatMap(({ id, front, demoted }) => {
  const look = LOOKS[id];
  if (!look) return [];
  const { color, figure, wooden, more } = look;
  return [front, demoted].map(
    (side): FactionUi => ({
      id: side.id,
      name: side.name,
      color,
      figure,
      wooden,
      pieces: {},
      deciding: {},
      actions: {},
      piles: {},
      sentence: () => null,
      ...more,
    }),
  );
});
/** Both sides of every hireling card, looked up by `factionUi` like the factions. */
export const hirelingUis: ReadonlyMap<FactionId, FactionUi> = new Map(uis.map((x) => [x.id, x]));
