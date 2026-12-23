import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';

const TILE = 46;

/** What a faction's board is printed on: its colour, with its own sign all over. */
export function boardColor({ faction }: { faction: FactionId }) {
  const { color, motif } = factionUi(faction);
  const sign = (x: number, y: number) => `<path transform='translate(${x} ${y})' d='${motif}'/>`;
  const tile = `<svg xmlns='http://www.w3.org/2000/svg' width='${TILE}' height='${TILE}'><g fill='#fff' fill-opacity='.15'>${sign(12, 12)}${sign(35, 35)}</g></svg>`;
  return {
    backgroundColor: `var(--color-board-${color})`,
    '--on-board': `var(--color-on-${color})`,
    ...(motif && { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(tile)}")` }),
  };
}
