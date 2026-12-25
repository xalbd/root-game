import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { backArt } from '../lib/art.ts';

const TILE = 46;

/** The sign all over the board of a faction without a picture. */
function pattern(motif: string) {
  const sign = (x: number, y: number) => `<path transform='translate(${x} ${y})' d='${motif}'/>`;
  const tile = `<svg xmlns='http://www.w3.org/2000/svg' width='${TILE}' height='${TILE}'><g fill='#fff' fill-opacity='.15'>${sign(12, 12)}${sign(35, 35)}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(tile)}")`;
}

/** What a faction's board is printed on, and what can be read on it. */
export function boardColor({ faction }: { faction: FactionId }) {
  const { color, motif, hasBack } = factionUi(faction);
  const own = `var(--color-board-${color})`;
  // Some of the plain colour lies over the picture, so that small text stays readable on it.
  const veil = `color-mix(in srgb, ${own} var(--board-veil-${color}, 45%), transparent)`;
  return {
    backgroundColor: own,
    '--on-board': `var(--color-on-${color})`,
    ...(hasBack
      ? {
          backgroundImage: `linear-gradient(${veil} 0 0), url("${backArt(faction)}")`,
          backgroundSize: 'auto, 80rem',
        }
      : motif && { backgroundImage: pattern(motif) }),
  };
}
