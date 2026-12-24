import { type FactionId, HIRELINGS, type HirelingId } from '@root/engine';
import { FIGURE as CORVID } from '../factions/corvid/icons.ts';
import { FIGURE as CULT } from '../factions/cult/icons.ts';
import { FIGURE as EYRIE } from '../factions/eyrie/icons.ts';
import { FIGURE as HUNDREDS } from '../factions/hundreds/icons.ts';
import { FIGURE as KEEPERS } from '../factions/keepers/icons.ts';
import { FIGURE as MARQUISE } from '../factions/marquise/icons.ts';
import { FIGURE as RIVERFOLK } from '../factions/riverfolk/icons.ts';
import type { FactionUi, Figure, Wooden } from '../factions/types.ts';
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
  flotilla: { color: 'teal', figure: RIVERFOLK, wooden: wood.FLOTILLA },
  prophets: { color: 'yellow', figure: CULT, wooden: wood.PROPHET },
  spies: { color: 'plum', figure: CORVID, wooden: wood.SPY },
  bearers: { color: 'red', figure: HUNDREDS, wooden: wood.BEARER },
  vaults: {
    color: 'steel',
    figure: KEEPERS,
    wooden: wood.KEEPER,
    more: { pieces: { vault: { one: 'a vault', many: 'vaults', icon: wood.VAULT_DOOR } } },
  },
  band: { color: 'magenta', figure: wood.outlineOf(wood.PLAYER, '#c3329f'), wooden: wood.PLAYER },
  protector: { color: 'gold', figure: wood.outlineOf(wood.PROTECTOR, '#a9791d'), wooden: wood.PROTECTOR },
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
