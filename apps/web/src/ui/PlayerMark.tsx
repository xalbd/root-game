import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { factionArt } from '../lib/art.ts';

/** How far the longest side of a figure reaches, next to shapes with a radius of about 1. */
const REACH = 1.12;

/** Around 0,0. */
export function FigureShape({ faction }: { faction: FactionId }) {
  const { figure, color } = factionUi(faction);
  if ('path' in figure) {
    return <path d={figure.path} fill={`var(--color-player-${color})`} stroke="white" strokeWidth={0.12} />;
  }
  const scale = (2 * REACH) / Math.max(figure.width, figure.height);
  const [width, height] = [figure.width * scale, figure.height * scale];
  return <image href={factionArt(faction)} x={-width / 2} y={-height / 2} width={width} height={height} />;
}

/** Stands for a player wherever their name is. */
export function PlayerMark({ faction, className = 'size-8' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" className={`shrink-0 ${className}`} aria-hidden="true">
      <FigureShape faction={faction} />
    </svg>
  );
}
